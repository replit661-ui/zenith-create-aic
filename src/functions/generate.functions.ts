import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const inputSchema = z.object({
  prompt: z.string().trim().min(3).max(2000),
});

const generationTool = {
  type: "function" as const,
  function: {
    name: "emit_website_blueprint",
    description:
      "Emit a complete, production-ready React + TypeScript website blueprint based on the user's prompt.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Short product name (1-3 words)." },
        tagline: { type: "string", description: "One-sentence tagline." },
        description: {
          type: "string",
          description: "2-3 sentences describing the website's purpose and audience.",
        },
        palette: {
          type: "object",
          description: "Cohesive color system. Use HSL strings like 'hsl(252 85% 62%)'.",
          properties: {
            background: { type: "string" },
            foreground: { type: "string" },
            primary: { type: "string" },
            accent: { type: "string" },
            muted: { type: "string" },
          },
          required: ["background", "foreground", "primary", "accent", "muted"],
          additionalProperties: false,
        },
        typography: {
          type: "object",
          properties: {
            display: { type: "string", description: "Display/heading font family name." },
            body: { type: "string", description: "Body font family name." },
          },
          required: ["display", "body"],
          additionalProperties: false,
        },
        navigation: {
          type: "array",
          items: { type: "string" },
          description: "List of nav link labels.",
        },
        sections: {
          type: "array",
          description: "Ordered list of homepage sections.",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              type: {
                type: "string",
                enum: ["hero", "features", "showcase", "pricing", "testimonials", "faq", "cta", "footer", "stats", "logos"],
              },
              heading: { type: "string" },
              subheading: { type: "string" },
              items: {
                type: "array",
                description: "Optional sub-items for the section (features, prices, etc.)",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string" },
                  },
                  required: ["title", "description"],
                  additionalProperties: false,
                },
              },
            },
            required: ["id", "type", "heading"],
            additionalProperties: false,
          },
        },
        components: {
          type: "array",
          description: "Reusable React component names to scaffold.",
          items: { type: "string" },
        },
        files: {
          type: "array",
          description: "Generated React + TypeScript files for this project.",
          items: {
            type: "object",
            properties: {
              path: { type: "string", description: "File path, e.g. src/App.tsx" },
              language: { type: "string", description: "tsx, ts, css, etc." },
              content: { type: "string", description: "Complete file contents." },
            },
            required: ["path", "language", "content"],
            additionalProperties: false,
          },
        },
      },
      required: [
        "name",
        "tagline",
        "description",
        "palette",
        "typography",
        "navigation",
        "sections",
        "components",
        "files",
      ],
      additionalProperties: false,
    },
  },
};

export type WebsiteBlueprint = {
  name: string;
  tagline: string;
  description: string;
  palette: {
    background: string;
    foreground: string;
    primary: string;
    accent: string;
    muted: string;
  };
  typography: { display: string; body: string };
  navigation: string[];
  sections: Array<{
    id: string;
    type: string;
    heading: string;
    subheading?: string;
    items?: Array<{ title: string; description: string }>;
  }>;
  components: string[];
  files: Array<{ path: string; language: string; content: string }>;
};

export const generateWebsite = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<{ blueprint: WebsiteBlueprint | null; error: string | null }> => {
    const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
    if (!LOVABLE_API_KEY) {
      return { blueprint: null, error: "AI is not configured. Please contact support." };
    }

    const systemPrompt = `You are NovaForge's senior product designer and React engineer. Given a short user prompt, design a complete, modern, production-ready website blueprint. 

Rules:
- Pick a bold, cohesive color palette appropriate to the product (avoid generic purple unless relevant). Use HSL strings.
- Choose tasteful, distinctive font pairings.
- Include 5-8 sections following a strong narrative.
- Generate 2-4 real React + TypeScript files (e.g. src/App.tsx, src/components/Hero.tsx) using Tailwind CSS classes. Files must contain complete, valid, well-written code.
- Keep total response under ~3500 tokens.

Always respond by calling the emit_website_blueprint tool.`;

    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: data.prompt },
          ],
          tools: [generationTool],
          tool_choice: { type: "function", function: { name: "emit_website_blueprint" } },
        }),
      });

      if (!res.ok) {
        if (res.status === 429) {
          return { blueprint: null, error: "Rate limit reached. Please try again in a moment." };
        }
        if (res.status === 402) {
          return { blueprint: null, error: "AI credits exhausted. Please add credits to continue." };
        }
        const text = await res.text();
        console.error("AI gateway error:", res.status, text);
        return { blueprint: null, error: `AI gateway error (${res.status}).` };
      }

      const json = await res.json();
      const toolCall = json?.choices?.[0]?.message?.tool_calls?.[0];
      const args = toolCall?.function?.arguments;
      if (!args) {
        return { blueprint: null, error: "AI did not return a blueprint." };
      }

      const blueprint = typeof args === "string" ? JSON.parse(args) : args;
      return { blueprint: blueprint as WebsiteBlueprint, error: null };
    } catch (err) {
      console.error("generateWebsite failed:", err);
      return { blueprint: null, error: "Generation failed. Please try again." };
    }
  });
