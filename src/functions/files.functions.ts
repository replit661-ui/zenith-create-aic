import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
  "bash",
  "py",
  "rb",
  "go",
  "rs",
  "java",
  "kt",
  "swift",
  "php",
  "c",
  "cc",
  "cpp",
  "h",
  "hpp",
  "cs",
  "sql",
  "graphql",
  "gql",
  "env",
  "gitignore",
  "editorconfig",
  "vue",
  "svelte",
  "astro",
]);
const TEXT_FILENAMES = new Set([
  "readme",
  "license",
  "dockerfile",
  "makefile",
  "procfile",
  "gemfile",
  "rakefile",
  ".gitignore",
  ".env",
  ".editorconfig",
  ".prettierrc",
  ".eslintrc",
  ".npmrc",
]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".turbo",
  ".cache",
  ".vercel",
  ".output",
  "coverage",
  "out",
]);
const MAX_FILE = 200 * 1024; // 200KB per file
const MAX_FILES = 400;

function parseGithubRepo(input: string) {
  const value = input.trim();
  const ssh = value.match(/^git@github\.com:([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i);
  if (ssh) return { owner: ssh[1], repo: ssh[2] };

  const normalized = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(normalized);
    if (!/(^|\.)github\.com$/i.test(url.hostname)) return null;
    const [owner, repoPart] = url.pathname.split("/").filter(Boolean);
    const repo = repoPart?.replace(/\.git$/i, "");
    if (!owner || !repo) return null;
    return { owner, repo };
  } catch {
    return null;
  }
}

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
  const name = p.split("/").pop()?.toLowerCase() ?? "";
  if (TEXT_FILENAMES.has(name)) return true;
  const ext = p.split(".").pop()?.toLowerCase() ?? "";
  return TEXT_EXT.has(ext);
}
function shouldSkip(p: string) {
  return p.split("/").some((seg) => SKIP_DIRS.has(seg));
}

const importSchema = z.object({
  projectId: z.string().uuid(),
  repoUrl: z.string().trim().min(3).max(500),
  branch: z.string().min(1).max(100).optional(),
  token: z.string().max(500).optional(),
});

export const importGithubRepo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => importSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Verify project ownership
    const { data: proj } = await supabase
      .from("projects")
      .select("id")
      .eq("id", data.projectId)
      .maybeSingle();
    if (!proj) return { ok: false, error: "Project not found", count: 0 };

    const parsed = parseGithubRepo(data.repoUrl);
    if (!parsed)
      return {
        ok: false,
        error: "Invalid GitHub URL. Expected https://github.com/owner/repo",
        count: 0,
      };
    const { owner, repo } = parsed;

    let token = data.token?.trim();
    if (!token) {
      const { data: secret } = await supabase
        .from("project_secrets")
        .select("github_token")
        .eq("project_id", data.projectId)
        .maybeSingle();
      token = secret?.github_token ?? undefined;
    }

    const headers: Record<string, string> = { "User-Agent": "NovaForge" };
    if (token) headers.Authorization = `Bearer ${token}`;

    let branch = data.branch;
    if (!branch) {
      const r = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
      if (!r.ok) {
        return {
          ok: false,
          error:
            r.status === 404
              ? "Repo not found or private (token required)"
              : `GitHub error ${r.status}`,
          count: 0,
        };
      }
      const info = (await r.json()) as { default_branch: string };
      branch = info.default_branch;
    }

    const treeRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers },
    );
    if (!treeRes.ok) {
      return { ok: false, error: `Could not read repo tree (${treeRes.status})`, count: 0 };
    }
    const tree = (await treeRes.json()) as {
      tree: Array<{ path: string; type: string; size?: number }>;
      truncated?: boolean;
    };

    const candidates = tree.tree
      .filter(
        (t) =>
          t.type === "blob" && !shouldSkip(t.path) && isText(t.path) && (t.size ?? 0) < MAX_FILE,
      )
      .slice(0, MAX_FILES);
    if (!candidates.length) {
      return {
        ok: false,
        error: "No importable text files found in this repository",
        count: 0,
        branch,
      };
    }

    let imported = 0;
    let lastError: string | null = null;
    const fileHeaders: Record<string, string> = {
      "User-Agent": "NovaForge",
      Accept: "application/vnd.github.raw",
    };
    if (token) fileHeaders.Authorization = `Bearer ${token}`;

    for (const entry of candidates) {
      const encodedPath = entry.path.split("/").map(encodeURIComponent).join("/");
      const url = `https://api.github.com/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;
      try {
        const fr = await fetch(url, { headers: fileHeaders });
        if (!fr.ok) {
          lastError = `GitHub file read failed (${fr.status}) for ${entry.path}`;
          continue;
        }
        const content = await fr.text();
        if (content.length > MAX_FILE) continue;

        const { error } = await supabase.from("project_files").upsert(
          {
            project_id: data.projectId,
            user_id: userId,
            path: entry.path,
            content,
            language: langFromPath(entry.path),
            size_bytes: content.length,
            source: "github",
          },
          { onConflict: "project_id,path" },
        );
        if (error) {
          lastError = error.message;
          console.error(`[github-import] database ${entry.path}`, error);
          continue;
        }
        imported++;
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Unknown import error";
        console.error(`[github-import] ${entry.path}`, err);
      }
    }

    if (imported === 0) {
      return {
        ok: false,
        error: lastError ?? "No files could be imported from this repository",
        count: 0,
        branch,
      };
    }

    await supabase.from("project_secrets").upsert(
      {
        project_id: data.projectId,
        user_id: userId,
        github_repo: `${owner}/${repo}`,
        github_token: token ?? null,
      },
      { onConflict: "project_id" },
    );

    return { ok: true, error: null, count: imported, branch };
  });
