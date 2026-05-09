import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

const schema = z.object({
  projectId: z.string().uuid(),
  instruction: z.string().min(1).max(8000),
  history: z.array(turnSchema).max(40).optional(),
});

const SYSTEM = `You are a senior full-stack engineer chatting with the user about their project.
You have access to the project files (path + possibly truncated content) listed below the conversation.

You can do TWO kinds of things:
1) Just talk: answer questions, explain code, propose ideas. No edits.
2) Make edits: change or create files to fulfill the user's request.

Reply ONLY as JSON with this exact shape:
{
  "reply": "natural language message to the user (markdown ok). Keep it concise.",
  "edits": [ { "path": "relative/file/path", "content": "FULL new file content" } ]
}

Rules:
- "edits" can be an empty array if no file changes are needed.
- For every edited or newly created file, return the COMPLETE final file content.
- Only include files you actually changed or created.
- Keep edits minimal and focused. Do not invent dependencies.
- Use the conversation history for context (follow-ups like "now make it red" refer to prior turns).
- Never include anything outside the JSON.`;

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

export const runAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const lovableKey = process.env.LOVABLE_API_KEY;
    if (!lovableKey) {
      return { ok: false as const, error: "AI not configured", reply: "", edits: 0 };
    }

    const { data: files } = await supabase
      .from("project_files")
      .select("path, content")
      .eq("project_id", data.projectId)
      .order("path");

    // Persist user message immediately
    await supabase.from("chat_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "user",
      content: data.instruction,
      channel: "agent",
    });

    // Build file context (cap each file at 6KB, total ~100KB)
    let total = 0;
    const ctxFiles: { path: string; content: string }[] = [];
    for (const f of files ?? []) {
      const snippet = f.content.length > 6000 ? f.content.slice(0, 6000) + "\n/* ...truncated... */" : f.content;
      if (total + snippet.length > 100_000) break;
      total += snippet.length;
      ctxFiles.push({ path: f.path, content: snippet });
    }

    const filesBlock = ctxFiles.length
      ? "\n\nProject files:\n" + ctxFiles.map((f) => `\n=== ${f.path} ===\n${f.content}`).join("\n")
      : "\n\n(No project files yet — you may create new ones.)";

    const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
      { role: "system", content: SYSTEM },
      ...(data.history ?? []).slice(-20).map((t) => ({ role: t.role, content: t.content })),
      { role: "user", content: data.instruction + filesBlock },
    ];

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.error("[agent] gateway", res.status, txt);
      const errMsg =
        res.status === 429 ? "Rate limited. Try again in a moment."
        : res.status === 402 ? "AI credits exhausted."
        : `AI error ${res.status}`;
      await supabase.from("chat_messages").insert({
        project_id: data.projectId,
        user_id: userId,
        role: "assistant",
        content: `❌ ${errMsg}`,
        channel: "agent",
      });
      return { ok: false as const, error: errMsg, reply: "", edits: 0 };
    }

    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = json.choices?.[0]?.message?.content ?? "";

    let parsed: { reply?: string; edits?: { path: string; content: string }[] };
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { reply: raw || "I couldn't produce a structured response.", edits: [] };
    }

    const editsArr = (parsed.edits ?? []).filter((e) => e?.path && typeof e.content === "string").slice(0, 50);
    let count = 0;
    for (const e of editsArr) {
      const path = e.path.replace(/^\/+/, "");
      const { error } = await supabase.from("project_files").upsert(
        {
          project_id: data.projectId,
          user_id: userId,
          path,
          content: e.content,
          language: langFromPath(path),
          size_bytes: e.content.length,
          source: "agent",
        },
        { onConflict: "project_id,path" },
      );
      if (!error) count++;
      else console.error("[agent] upsert", path, error);
    }

    const reply = parsed.reply?.trim() || (count ? `Updated ${count} file(s).` : "Done.");
    const finalContent = count ? `${reply}\n\n_✏️ Edited ${count} file${count === 1 ? "" : "s"}._` : reply;

    await supabase.from("chat_messages").insert({
      project_id: data.projectId,
      user_id: userId,
      role: "assistant",
      content: finalContent,
      channel: "agent",
    });

    return { ok: true as const, error: null, reply: finalContent, edits: count };
  });
