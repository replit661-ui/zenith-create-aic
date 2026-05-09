import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { motion, AnimatePresence } from "framer-motion";
import JSZip from "jszip";
import {
  Upload,
  Github,
  FileCode,
  Loader2,
  Save,
  Trash2,
  Download,
  Plus,
  Search,
  FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { importGithubRepo } from "@/functions/files.functions";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

interface ProjectFile {
  id: string;
  path: string;
  content: string;
  language: string | null;
  source: string;
  size_bytes: number;
}

const TEXT_EXT = new Set([
  "ts",
  "tsx",
  "js",
  "jsx",
  "json",
  "md",
  "mdx",
  "css",
  "scss",
  "sass",
  "less",
  "html",
  "htm",
  "txt",
  "yml",
  "yaml",
  "toml",
  "xml",
  "svg",
  "sh",
  "py",
  "rb",
  "go",
  "rs",
  "sql",
  "env",
  "gitignore",
  "editorconfig",
  "vue",
  "svelte",
  "astro",
]);
function langFromPath(p: string) {
  const ext = p.split(".").pop()?.toLowerCase() ?? "";
  if (["ts", "tsx"].includes(ext)) return "typescript";
  if (["js", "jsx"].includes(ext)) return "javascript";
  if (ext === "json") return "json";
  if (["md", "mdx"].includes(ext)) return "markdown";
  if (["css", "scss", "sass", "less"].includes(ext)) return "css";
  if (["html", "htm"].includes(ext)) return "html";
  if (["yml", "yaml"].includes(ext)) return "yaml";
  return ext || "plaintext";
}
function isText(p: string) {
  const ext = p.split(".").pop()?.toLowerCase() ?? "";
  return TEXT_EXT.has(ext);
}

export function FilesPanel({ projectId, userId }: { projectId: string; userId: string }) {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [importing, setImporting] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [repoUrl, setRepoUrl] = useState("");
  const [token, setToken] = useState("");
  const [branch, setBranch] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importRepo = useServerFn(importGithubRepo);
  const { session } = useAuth();

  const refresh = async () => {
    const { data } = await supabase
      .from("project_files")
      .select("id, path, content, language, source, size_bytes")
      .eq("project_id", projectId)
      .order("path", { ascending: true });
    const list = data ?? [];
    setFiles(list);
    if (list.length && !activeId) {
      setActiveId(list[0].id);
      setDraft(list[0].content);
    }
    setLoading(false);
  };

  useEffect(() => {
    void refresh(); /* eslint-disable-next-line */
  }, [projectId]);

  const active = files.find((f) => f.id === activeId);
  const dirty = active && draft !== active.content;

  const handleSelect = (f: ProjectFile) => {
    setActiveId(f.id);
    setDraft(f.content);
  };

  const handleSave = async () => {
    if (!active) return;
    const { error } = await supabase
      .from("project_files")
      .update({ content: draft, size_bytes: draft.length })
      .eq("id", active.id);
    if (error) return toast.error("Failed to save");
    toast.success("Saved");
    setFiles((arr) =>
      arr.map((x) => (x.id === active.id ? { ...x, content: draft, size_bytes: draft.length } : x)),
    );
  };

  const handleDelete = async (f: ProjectFile) => {
    if (!confirm(`Delete ${f.path}?`)) return;
    await supabase.from("project_files").delete().eq("id", f.id);
    setFiles((arr) => arr.filter((x) => x.id !== f.id));
    if (activeId === f.id) {
      setActiveId(null);
      setDraft("");
    }
  };

  const handleNew = async () => {
    const path = prompt("New file path (e.g. src/components/Hero.tsx):");
    if (!path) return;
    const { data, error } = await supabase
      .from("project_files")
      .insert({
        project_id: projectId,
        user_id: userId,
        path,
        content: "",
        language: langFromPath(path),
        source: "manual",
        size_bytes: 0,
      })
      .select("id, path, content, language, source, size_bytes")
      .single();
    if (error || !data) return toast.error(error?.message ?? "Failed");
    setFiles((arr) => [...arr, data].sort((a, b) => a.path.localeCompare(b.path)));
    setActiveId(data.id);
    setDraft("");
  };

  const handleUpload = async (input: FileList | null) => {
    if (!input || !input.length) return;
    setImporting(true);
    let imported = 0;
    try {
      for (const file of Array.from(input)) {
        if (file.name.toLowerCase().endsWith(".zip")) {
          const zip = await JSZip.loadAsync(await file.arrayBuffer());
          // Optionally store the zip in storage for reference
          await supabase.storage
            .from("project-uploads")
            .upload(`${userId}/${projectId}/${Date.now()}-${file.name}`, file, { upsert: false })
            .catch(() => null);
          const entries = Object.values(zip.files).filter((e) => !e.dir);
          for (const entry of entries.slice(0, 400)) {
            if (!isText(entry.name)) continue;
            if (
              entry.name
                .split("/")
                .some((s) => ["node_modules", ".git", "dist", "build"].includes(s))
            )
              continue;
            const content = await entry.async("string");
            if (content.length > 200_000) continue;
            await supabase.from("project_files").upsert(
              {
                project_id: projectId,
                user_id: userId,
                path: entry.name,
                content,
                language: langFromPath(entry.name),
                source: "upload",
                size_bytes: content.length,
              },
              { onConflict: "project_id,path" },
            );
            imported++;
          }
        } else {
          const content = await file.text();
          await supabase.from("project_files").upsert(
            {
              project_id: projectId,
              user_id: userId,
              path: file.name,
              content,
              language: langFromPath(file.name),
              source: "upload",
              size_bytes: content.length,
            },
            { onConflict: "project_id,path" },
          );
          imported++;
        }
      }
      toast.success(`Imported ${imported} file${imported === 1 ? "" : "s"}`);
      await refresh();
    } catch (e) {
      console.error(e);
      toast.error("Upload failed");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleGithub = async () => {
    if (!repoUrl.trim()) return toast.error("Paste a GitHub repo URL");
    if (!session?.access_token) return toast.error("Please sign in again before importing");
    setImporting(true);
    try {
      const res = await importRepo({
        headers: { Authorization: `Bearer ${session.access_token}` },
        data: {
          projectId,
          repoUrl: repoUrl.trim(),
          branch: branch.trim() || undefined,
          token: token.trim() || undefined,
        },
      });
      if (!res.ok) toast.error(res.error ?? "Import failed");
      else {
        toast.success(`Imported ${res.count} files from ${res.branch}`);
        setShowImport(false);
        setRepoUrl("");
        setToken("");
        setBranch("");
        await refresh();
      }
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async () => {
    const zip = new JSZip();
    files.forEach((f) => zip.file(f.path, f.content));
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "project.zip";
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = files.filter((f) => f.path.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Sidebar: file list + actions */}
      <div className="w-72 border-r border-border/50 bg-card/30 flex flex-col">
        <div className="p-3 border-b border-border/50 space-y-2">
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 text-xs"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              <Upload className="size-3.5 mr-1" /> Upload
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 text-xs"
              onClick={() => setShowImport((v) => !v)}
              disabled={importing}
            >
              <Github className="size-3.5 mr-1" /> GitHub
            </Button>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" variant="ghost" className="flex-1 text-xs" onClick={handleNew}>
              <Plus className="size-3.5 mr-1" /> New
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="flex-1 text-xs"
              onClick={handleExport}
              disabled={!files.length}
            >
              <Download className="size-3.5 mr-1" /> Export
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            accept=".zip,.ts,.tsx,.js,.jsx,.json,.md,.css,.html,.txt,.yml,.yaml,.svg,.py,.rb,.go,.rs,.sql"
            onChange={(e) => handleUpload(e.target.files)}
          />
          <div className="relative">
            <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files..."
              className="pl-8 h-8 text-xs"
            />
          </div>
        </div>

        <AnimatePresence>
          {showImport && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-border/50 overflow-hidden"
            >
              <div className="p-3 space-y-2 bg-muted/20">
                <Input
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="h-8 text-xs"
                />
                <Input
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="branch (default: main)"
                  className="h-8 text-xs"
                />
                <Input
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Personal Access Token (private repos)"
                  type="password"
                  className="h-8 text-xs"
                />
                <Button
                  size="sm"
                  className="w-full bg-gradient-primary text-primary-foreground"
                  onClick={handleGithub}
                  disabled={importing}
                >
                  {importing ? (
                    <Loader2 className="size-3.5 animate-spin mr-1" />
                  ) : (
                    <Github className="size-3.5 mr-1" />
                  )}
                  Import repo
                </Button>
                <p className="text-[10px] text-muted-foreground leading-snug">
                  Token is stored encrypted per-project. Create one at github.com/settings/tokens
                  with the <code>repo</code> scope.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="text-center py-12 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin mx-auto mb-2" /> Loading...
            </div>
          ) : !filtered.length ? (
            <div className="text-center py-10 px-4 text-xs text-muted-foreground">
              <FolderOpen className="size-6 mx-auto mb-2 opacity-50" />
              No files yet. Upload a ZIP, import a GitHub repo, or create one.
            </div>
          ) : (
            filtered.map((f) => (
              <div
                key={f.id}
                className={`group flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg cursor-pointer transition ${
                  activeId === f.id
                    ? "bg-primary/15 text-foreground"
                    : "text-muted-foreground hover:bg-muted/40"
                }`}
                onClick={() => handleSelect(f)}
              >
                <FileCode className="size-3.5 shrink-0" />
                <span className="truncate flex-1">{f.path}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(f);
                  }}
                  className="opacity-0 group-hover:opacity-100 transition"
                >
                  <Trash2 className="size-3 hover:text-destructive" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {active ? (
          <>
            <div className="px-4 py-2 border-b border-border/50 flex items-center justify-between bg-card/20">
              <div className="flex items-center gap-2 text-xs">
                <FileCode className="size-3.5 text-primary" />
                <span className="font-mono">{active.path}</span>
                {dirty && <span className="size-1.5 rounded-full bg-accent" />}
                <span className="text-muted-foreground capitalize">· {active.source}</span>
              </div>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={!dirty}
                className="bg-gradient-primary text-primary-foreground h-7 text-xs"
              >
                <Save className="size-3.5 mr-1" /> Save
              </Button>
            </div>
            <div className="flex-1 overflow-hidden">
              <Editor
                theme="vs-dark"
                language={active.language ?? langFromPath(active.path)}
                value={draft}
                onChange={(v) => setDraft(v ?? "")}
                options={{ minimap: { enabled: false }, fontSize: 13, automaticLayout: true }}
              />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-muted-foreground p-8">
            <FolderOpen className="size-10 mb-3 opacity-50" />
            <p className="text-sm">Select a file to edit, or import a project to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}
