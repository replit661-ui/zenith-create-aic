import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Sparkles, LogOut, Search, Star, Trash2, ArrowRight, Loader2, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard")({
  component: Dashboard,
  head: () => ({ meta: [{ title: "Dashboard · NovaForge AI" }] }),
});

interface Project {
  id: string;
  name: string;
  description: string | null;
  prompt: string | null;
  is_favorite: boolean;
  status: string;
  updated_at: string;
}

function Dashboard() {
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/auth" });
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("projects")
      .select("*")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        else setProjects(data ?? []);
        setLoading(false);
      });
  }, [user]);

  const refresh = async () => {
    const { data } = await supabase.from("projects").select("*").order("updated_at", { ascending: false });
    setProjects(data ?? []);
  };

  const toggleFav = async (p: Project) => {
    await supabase.from("projects").update({ is_favorite: !p.is_favorite }).eq("id", p.id);
    refresh();
  };

  const remove = async (id: string) => {
    await supabase.from("projects").delete().eq("id", id);
    toast.success("Project deleted");
    refresh();
  };

  const filtered = projects.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 glass border-b border-border/50 px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-gradient-accent flex items-center justify-center glow">
              <Sparkles className="size-4 text-primary-foreground" />
            </div>
            <span className="font-display font-bold">
              Nova<span className="text-gradient">Forge</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground hidden sm:inline">{user.email}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await signOut();
                navigate({ to: "/" });
              }}
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10"
        >
          <div>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">
              Your <span className="text-gradient">workspace</span>
            </h1>
            <p className="text-muted-foreground mt-2">Manage and ship your AI-built projects.</p>
          </div>
          <NewProjectDialog open={open} setOpen={setOpen} onCreated={refresh} userId={user.id} />
        </motion.div>

        <div className="relative mb-8 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 glass border-border/50"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState onNew={() => setOpen(true)} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence>
              {filtered.map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.04 }}
                  className="group relative glass rounded-2xl p-5 hover:border-primary/40 transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="size-10 rounded-xl bg-gradient-primary flex items-center justify-center glow">
                      <FolderOpen className="size-5 text-primary-foreground" />
                    </div>
                    <button onClick={() => toggleFav(p)} className="text-muted-foreground hover:text-accent transition">
                      <Star className={`size-4 ${p.is_favorite ? "fill-accent text-accent" : ""}`} />
                    </button>
                  </div>
                  <h3 className="font-display font-semibold text-lg truncate">{p.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 mt-1 min-h-[2.5em]">
                    {p.description || p.prompt || "No description"}
                  </p>
                  <div className="flex items-center justify-between mt-5 pt-4 border-t border-border/40">
                    <span className="text-xs text-muted-foreground">
                      {new Date(p.updated_at).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="size-8 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => remove(p.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                      <Link
                        to="/builder/$projectId"
                        params={{ projectId: p.id }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:text-accent transition"
                      >
                        Open <ArrowRight className="size-3" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>
    </div>
  );
}

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="text-center py-20 glass rounded-3xl">
      <div className="size-16 rounded-2xl bg-gradient-accent flex items-center justify-center mx-auto mb-4 glow-lg">
        <Sparkles className="size-7 text-primary-foreground" />
      </div>
      <h3 className="font-display text-xl font-semibold">No projects yet</h3>
      <p className="text-muted-foreground mt-2">Start by describing what you want to build.</p>
      <Button onClick={onNew} className="mt-6 bg-gradient-primary text-primary-foreground glow">
        <Plus className="size-4 mr-1" /> New project
      </Button>
    </div>
  );
}

function NewProjectDialog({
  open, setOpen, onCreated, userId,
}: { open: boolean; setOpen: (v: boolean) => void; onCreated: () => void; userId: string }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [creating, setCreating] = useState(false);

  const create = async () => {
    if (!name.trim()) return toast.error("Give your project a name");
    setCreating(true);
    const { data, error } = await supabase
      .from("projects")
      .insert({ user_id: userId, name: name.trim(), prompt: prompt.trim() || null, description: prompt.trim() || null })
      .select()
      .single();
    setCreating(false);
    if (error || !data) return toast.error(error?.message ?? "Failed");
    toast.success("Project created");
    setOpen(false);
    onCreated();
    navigate({ to: "/builder/$projectId", params: { projectId: data.id } });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-primary text-primary-foreground glow">
          <Plus className="size-4 mr-1" /> New project
        </Button>
      </DialogTrigger>
      <DialogContent className="glass border-border/50 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Create a new project</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <Input placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} className="bg-input/50" />
          <Textarea
            placeholder="Describe what you want to build..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            className="bg-input/50 resize-none"
          />
          <Button onClick={create} disabled={creating} className="w-full bg-gradient-primary text-primary-foreground glow">
            {creating ? <Loader2 className="size-4 animate-spin" /> : "Create & open builder"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
