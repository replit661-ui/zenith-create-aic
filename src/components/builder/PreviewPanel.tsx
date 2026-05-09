import { useEffect, useRef, useState } from "react";
import sdk, { type VM } from "@stackblitz/sdk";
import { Loader2, RefreshCw, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface FileRow { path: string; content: string }

const TEMPLATE_DETECT = (paths: string[]): "node" | "html" => {
  if (paths.includes("package.json")) return "node";
  if (paths.some((p) => p === "index.html" || p.endsWith("/index.html"))) return "html";
  return "html";
};

export function PreviewPanel({ projectId }: { projectId: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const vmRef = useRef<VM | null>(null);
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("project_files")
        .select("path, content")
        .eq("project_id", projectId);
      if (cancelled) return;
      const rows: FileRow[] = data ?? [];
      if (!rows.length) { setEmpty(true); setLoading(false); return; }
      setEmpty(false);

      const files: Record<string, string> = {};
      for (const r of rows) files[r.path.replace(/^\/+/, "")] = r.content;

      const template = TEMPLATE_DETECT(Object.keys(files));
      try {
        if (!containerRef.current) return;
        containerRef.current.innerHTML = "";
        const vm = await sdk.embedProject(
          containerRef.current,
          {
            title: "NovaForge Preview",
            description: "Live preview",
            template,
            files,
          },
          { height: "100%", openFile: template === "node" ? "package.json" : "index.html", view: "preview", hideExplorer: true, hideNavigation: true, terminalHeight: 0 },
        );
        vmRef.current = vm;
      } catch (e) {
        console.error(e);
        toast.error("Preview failed to start");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [projectId, reloadKey]);

  if (empty) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center text-muted-foreground p-8">
        <p className="text-sm">No files yet. Import a repo or upload files to preview.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-3 py-2 border-b border-border/50 flex items-center justify-between bg-card/20">
        <div className="text-xs text-muted-foreground">Live preview · powered by StackBlitz</div>
        <div className="flex gap-1.5">
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setReloadKey((k) => k + 1)}>
            <RefreshCw className="size-3.5 mr-1" /> Reload
          </Button>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => vmRef.current?.preview.getUrl().then((u) => u && window.open(u, "_blank"))}>
            <ExternalLink className="size-3.5 mr-1" /> Open
          </Button>
        </div>
      </div>
      <div className="flex-1 relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60 z-10">
            <Loader2 className="size-5 animate-spin text-primary" />
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </div>
  );
}
