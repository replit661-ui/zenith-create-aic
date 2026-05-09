import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Bot, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useServerFn } from "@tanstack/react-start";
import { runAgent } from "@/functions/agent.functions";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { motion } from "framer-motion";

interface Turn { id: string; role: "user" | "assistant"; content: string }

export function AgentPanel({ projectId, onChanged }: { projectId: string; onChanged?: () => void }) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Turn[]>([]);
  const agent = useServerFn(runAgent);
  const { session } = useAuth();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load history
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("chat_messages")
        .select("id, role, content")
        .eq("project_id", projectId)
        .eq("channel", "agent")
        .order("created_at", { ascending: true });
      if (data) setLog(data.map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content })));
    })();
  }, [projectId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [log, busy]);

  const send = async () => {
    const text = input.trim();
    if (!text) return;
    if (!session?.access_token) { toast.error("Sign in again"); return; }
    setInput("");

    const optimistic: Turn = { id: crypto.randomUUID(), role: "user", content: text };
    const history = log.map((t) => ({ role: t.role, content: t.content }));
    setLog((l) => [...l, optimistic]);
    setBusy(true);

    try {
      const res = await agent({
        headers: { Authorization: `Bearer ${session.access_token}` },
        data: { projectId, instruction: text, history },
      });
      const reply = res.ok ? res.reply : `❌ ${res.error}`;
      setLog((l) => [...l, { id: crypto.randomUUID(), role: "assistant", content: reply }]);
      if (res.ok && res.edits > 0) {
        toast.success(`Edited ${res.edits} file(s)`);
        onChanged?.();
      } else if (!res.ok) {
        toast.error(res.error ?? "Agent failed");
      }
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "Agent failed";
      setLog((l) => [...l, { id: crypto.randomUUID(), role: "assistant", content: `❌ ${msg}` }]);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 py-2 border-b border-border/50 flex items-center gap-2 text-xs">
        <Bot className="size-4 text-primary" />
        <span>AI Build Agent</span>
        <span className="ml-auto text-[10px] text-muted-foreground">Free · gemini-2.5-flash-lite</span>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {log.length === 0 && (
          <div className="text-center py-12 text-sm text-muted-foreground">
            <Bot className="size-6 mx-auto mb-2 text-primary" />
            Chat with the agent — ask questions or request changes. It remembers the conversation.
          </div>
        )}
        {log.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-2 ${t.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {t.role === "assistant" && (
              <div className="size-6 rounded-lg bg-gradient-accent flex items-center justify-center shrink-0">
                <Bot className="size-3.5 text-primary-foreground" />
              </div>
            )}
            <div
              className={`text-sm rounded-2xl px-3 py-2 max-w-[80%] whitespace-pre-wrap break-words ${
                t.role === "user" ? "bg-gradient-primary text-primary-foreground" : "glass"
              }`}
            >
              {t.content}
            </div>
            {t.role === "user" && (
              <div className="size-6 rounded-lg bg-muted flex items-center justify-center shrink-0">
                <User className="size-3.5" />
              </div>
            )}
          </motion.div>
        ))}
        {busy && (
          <div className="flex gap-2">
            <div className="size-6 rounded-lg bg-gradient-accent flex items-center justify-center shrink-0">
              <Bot className="size-3.5 text-primary-foreground" />
            </div>
            <div className="glass rounded-2xl px-3 py-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Thinking...
            </div>
          </div>
        )}
      </div>
      <div className="p-3 border-t border-border/50">
        <div className="glass rounded-xl p-1.5 flex items-end gap-1.5">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder='Message the agent — e.g. "add a dark mode toggle"'
            rows={2}
            className="flex-1 bg-transparent resize-none border-0 outline-none text-sm px-2 py-1.5 placeholder:text-muted-foreground"
          />
          <Button onClick={send} disabled={busy || !input.trim()} size="sm" className="bg-gradient-primary text-primary-foreground glow">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
