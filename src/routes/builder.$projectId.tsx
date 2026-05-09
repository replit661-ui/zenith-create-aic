import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import Editor from "@monaco-editor/react";
import {
  ArrowLeft, Sparkles, Send, Loader2, Code2, Eye, Palette, FileCode,
  MessageSquare, Wand2, FolderGit2, Monitor, Bot,
} from "lucide-react";
import { FilesPanel } from "@/components/builder/FilesPanel";
import { PreviewPanel } from "@/components/builder/PreviewPanel";
import { AgentPanel } from "@/components/builder/AgentPanel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { generateWebsite, type WebsiteBlueprint } from "@/functions/generate.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/builder/$projectId")({
  component: Builder,
  head: () => ({ meta: [{ title: "Builder · NovaForge AI" }] }),
});

interface Msg { id: string; role: string; content: string }

function Builder() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [project, setProject] = useState<{ name: string; blueprint: WebsiteBlueprint | null } | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeFile, setActiveFile] = useState(0);
  const [filesVersion, setFilesVersion] = useState(0);
  const generate = useServerFn(generateWebsite);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/auth" });
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: p } = await supabase
        .from("projects")
        .select("name, blueprint")
        .eq("id", projectId)
        .single();
      if (p) setProject({ name: p.name, blueprint: (p.blueprint as WebsiteBlueprint | null) ?? null });
      const { data: m } = await supabase
        .from("chat_messages")
        .select("id, role, content")
        .eq("project_id", projectId)
        .order("created_at", { ascending: true });
      setMessages(m ?? []);
    })();
  }, [user, projectId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || !user) return;
    setInput("");
    setBusy(true);

    const userMsg = { id: crypto.randomUUID(), role: "user", content: text };
    setMessages((m) => [...m, userMsg]);
    await supabase.from("chat_messages").insert({
      project_id: projectId, user_id: user.id, role: "user", content: text,
    });

    try {
      const res = await generate({ data: { prompt: text } });
      if (res.error || !res.blueprint) {
        toast.error(res.error ?? "Generation failed");
        return;
      }
      const reply = `Generated **${res.blueprint.name}** — ${res.blueprint.sections.length} sections, ${res.blueprint.files.length} files.`;
      const aiMsg = { id: crypto.randomUUID(), role: "assistant", content: reply };
      setMessages((m) => [...m, aiMsg]);
      await supabase.from("chat_messages").insert({
        project_id: projectId, user_id: user.id, role: "assistant", content: reply,
      });
      await supabase
        .from("projects")
        .update({ blueprint: res.blueprint as never, status: "generated" })
        .eq("id", projectId);
      setProject((p) => (p ? { ...p, blueprint: res.blueprint! } : p));
    } catch (e) {
      console.error(e);
      toast.error("Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || !user || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  const bp = project.blueprint;

  return (
    <div className="h-screen flex flex-col">
      <header className="glass border-b border-border/50 px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link to="/dashboard">
            <Button size="sm" variant="ghost"><ArrowLeft className="size-4" /></Button>
          </Link>
          <div className="size-7 rounded-lg bg-gradient-accent flex items-center justify-center">
            <Sparkles className="size-3.5 text-primary-foreground" />
          </div>
          <div>
            <div className="font-display font-semibold text-sm">{project.name}</div>
            <div className="text-[10px] text-muted-foreground">NovaForge Builder</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground glass px-2.5 py-1 rounded-full">
            <span className="size-1.5 rounded-full bg-accent animate-pulse-glow" />
            {bp ? "Ready" : "Awaiting prompt"}
          </span>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-[400px_1fr] overflow-hidden">
        {/* Chat panel */}
        <aside className="flex flex-col border-r border-border/50 bg-card/30">
          <div className="p-3 border-b border-border/50 flex items-center gap-2 text-sm font-medium">
            <MessageSquare className="size-4 text-primary" /> AI Conversation
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-12 text-sm text-muted-foreground">
                <Wand2 className="size-6 mx-auto mb-3 text-primary" />
                Describe what you want and the AI will build it.
              </div>
            )}
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`text-sm rounded-2xl p-3 ${
                  m.role === "user"
                    ? "bg-gradient-primary text-primary-foreground ml-6"
                    : "glass mr-6"
                }`}
              >
                {m.content}
              </motion.div>
            ))}
            {busy && (
              <div className="glass rounded-2xl p-3 mr-6 flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Generating blueprint...
              </div>
            )}
          </div>
          <div className="p-3 border-t border-border/50">
            <div className="relative glass rounded-xl p-1.5 flex items-end gap-1.5">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
                }}
                placeholder="Tell the AI what to build..."
                rows={2}
                className="flex-1 bg-transparent resize-none border-0 outline-none text-sm px-2 py-1.5 placeholder:text-muted-foreground"
              />
              <Button onClick={send} disabled={busy || !input.trim()} size="sm" className="bg-gradient-primary text-primary-foreground glow">
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              </Button>
            </div>
          </div>
        </aside>

        {/* Preview / code */}
        <section className="flex flex-col overflow-hidden">
          <Tabs defaultValue="overview" className="flex-1 flex flex-col">
            <TabsList className="m-3 w-fit">
              <TabsTrigger value="overview"><Eye className="size-3.5 mr-1.5" />Overview</TabsTrigger>
              <TabsTrigger value="design"><Palette className="size-3.5 mr-1.5" />Design</TabsTrigger>
              <TabsTrigger value="code"><Code2 className="size-3.5 mr-1.5" />Blueprint</TabsTrigger>
              <TabsTrigger value="files"><FolderGit2 className="size-3.5 mr-1.5" />Files</TabsTrigger>
              <TabsTrigger value="preview"><Monitor className="size-3.5 mr-1.5" />Preview</TabsTrigger>
              <TabsTrigger value="agent"><Bot className="size-3.5 mr-1.5" />Agent</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="flex-1 overflow-y-auto px-6 pb-6 mt-0">
              {!bp ? <EmptyBuilder /> : (
                <div className="max-w-3xl space-y-6">
                  <div>
                    <h2 className="font-display text-3xl font-bold">{bp.name}</h2>
                    <p className="text-muted-foreground mt-1">{bp.tagline}</p>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <Stat label="Sections" value={bp.sections.length} />
                    <Stat label="Components" value={bp.components.length} />
                    <Stat label="Files" value={bp.files.length} />
                  </div>
                  <div className="space-y-3">
                    {bp.sections.map((s) => (
                      <div key={s.id} className="glass rounded-xl p-4">
                        <div className="text-xs uppercase tracking-wider text-primary">{s.type}</div>
                        <div className="font-display font-semibold mt-1">{s.heading}</div>
                        {s.subheading && <div className="text-sm text-muted-foreground mt-1">{s.subheading}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="design" className="flex-1 overflow-y-auto px-6 pb-6 mt-0">
              {!bp ? <EmptyBuilder /> : (
                <div className="max-w-3xl space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-semibold mb-3">Color palette</h3>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      {Object.entries(bp.palette).map(([k, v]) => (
                        <div key={k} className="glass rounded-xl overflow-hidden">
                          <div className="h-20" style={{ background: `hsl(${v})` }} />
                          <div className="p-2 text-xs">
                            <div className="font-medium">{k}</div>
                            <div className="text-muted-foreground truncate">{v}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold mb-3">Typography</h3>
                    <div className="glass rounded-xl p-4 space-y-1 text-sm">
                      <div><span className="text-muted-foreground">Display:</span> {bp.typography.display}</div>
                      <div><span className="text-muted-foreground">Body:</span> {bp.typography.body}</div>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="code" className="flex-1 flex overflow-hidden mt-0">
              {!bp ? <div className="flex-1 px-6"><EmptyBuilder /></div> : (
                <div className="flex-1 grid grid-cols-[220px_1fr] overflow-hidden">
                  <div className="border-r border-border/50 overflow-y-auto p-2 bg-card/30">
                    {bp.files.map((f, i) => (
                      <button
                        key={f.path}
                        onClick={() => setActiveFile(i)}
                        className={`w-full text-left text-xs px-2.5 py-2 rounded-lg flex items-center gap-2 transition ${
                          activeFile === i ? "bg-primary/15 text-foreground" : "text-muted-foreground hover:bg-muted/40"
                        }`}
                      >
                        <FileCode className="size-3.5 shrink-0" />
                        <span className="truncate">{f.path}</span>
                      </button>
                    ))}
                  </div>
                  <div className="overflow-hidden">
                    {bp.files[activeFile] && (
                      <Editor
                        theme="vs-dark"
                        language={bp.files[activeFile].language}
                        value={bp.files[activeFile].content}
                        options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13 }}
                      />
                    )}
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="files" className="flex-1 flex overflow-hidden mt-0">
              <FilesPanel key={filesVersion} projectId={projectId} userId={user.id} />
            </TabsContent>

            <TabsContent value="preview" className="flex-1 flex overflow-hidden mt-0">
              <PreviewPanel key={filesVersion} projectId={projectId} />
            </TabsContent>

            <TabsContent value="agent" className="flex-1 flex overflow-hidden mt-0">
              <AgentPanel projectId={projectId} onChanged={() => setFilesVersion((v) => v + 1)} />
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass rounded-xl p-4">
      <div className="text-3xl font-display font-bold text-gradient">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{label}</div>
    </div>
  );
}

function EmptyBuilder() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20 text-muted-foreground">
      <div className="size-14 rounded-2xl bg-gradient-accent flex items-center justify-center mb-4 glow">
        <Wand2 className="size-6 text-primary-foreground" />
      </div>
      <p className="text-sm">Send a prompt in the chat to generate your project.</p>
    </div>
  );
}
