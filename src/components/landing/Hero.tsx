import { motion } from "framer-motion";
import { ArrowRight, Loader2, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import heroOrb from "@/assets/hero-orb.jpg";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { generateWebsite, type WebsiteBlueprint } from "@/functions/generate.functions";
import { BlueprintPreview } from "./BlueprintPreview";
import { toast } from "sonner";

const suggestions = [
  "A SaaS landing page for an AI note app",
  "Portfolio for a 3D motion designer",
  "Crypto dashboard with live charts",
  "Restaurant site with online booking",
];

export function Hero() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [blueprint, setBlueprint] = useState<WebsiteBlueprint | null>(null);
  const generate = useServerFn(generateWebsite);

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (trimmed.length < 3) {
      toast.error("Describe what you'd like to build (at least a few words).");
      return;
    }
    setLoading(true);
    try {
      const res = await generate({ data: { prompt: trimmed } });
      if (res.error || !res.blueprint) {
        toast.error(res.error ?? "Generation failed.");
        return;
      }
      setBlueprint(res.blueprint);
      toast.success(`Generated "${res.blueprint.name}"`);
    } catch (e) {
      console.error(e);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-32 pb-20 px-6">
      <div className="absolute inset-0 grid-pattern opacity-40" />
      <div className="absolute inset-0 bg-gradient-radial" />
      <motion.img
        src={heroOrb}
        alt=""
        width={1280}
        height={1280}
        className="absolute -z-10 right-[-20%] top-[-10%] w-[900px] max-w-none opacity-60 mix-blend-screen animate-float-slow"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 0.6, scale: 1 }}
        transition={{ duration: 1.5 }}
      />
      <motion.img
        src={heroOrb}
        alt=""
        width={1280}
        height={1280}
        loading="lazy"
        className="absolute -z-10 left-[-30%] bottom-[-20%] w-[700px] max-w-none opacity-30 mix-blend-screen animate-float-slow"
        style={{ animationDelay: "2s" }}
      />

      <div className="relative max-w-5xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 glass rounded-full px-4 py-1.5 text-xs text-muted-foreground mb-8"
        >
          <span className="size-1.5 rounded-full bg-accent animate-pulse-glow" />
          Introducing NovaForge 2.0 — AI websites in seconds
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
          className="font-display text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight leading-[0.95]"
        >
          Build anything.
          <br />
          <span className="text-gradient">Just describe it.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto"
        >
          NovaForge turns natural language into production-ready React apps.
          Design, code, and ship beautiful products at the speed of thought.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="mt-12 max-w-2xl mx-auto"
        >
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-accent rounded-2xl blur-xl opacity-50 group-hover:opacity-80 transition-opacity" />
            <div className="relative glass rounded-2xl p-2 flex items-center gap-2">
              <Wand2 className="size-5 text-primary ml-3 shrink-0" />
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !loading) handleGenerate();
                }}
                disabled={loading}
                placeholder="Describe the app you want to build..."
                className="flex-1 bg-transparent border-0 outline-none text-base placeholder:text-muted-foreground py-3 px-2 disabled:opacity-60"
              />
              <Button
                onClick={handleGenerate}
                disabled={loading}
                className="bg-gradient-primary text-primary-foreground hover:opacity-90 glow rounded-xl gap-1.5 min-w-[120px]"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Generating
                  </>
                ) : (
                  <>
                    Generate <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => setPrompt(s)}
                disabled={loading}
                className="text-xs text-muted-foreground glass rounded-full px-3 py-1.5 hover:text-foreground transition-colors disabled:opacity-50"
              >
                <Sparkles className="size-3 inline mr-1.5 -mt-0.5" />
                {s}
              </button>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 1 }}
          className="mt-16 flex items-center justify-center gap-8 text-xs text-muted-foreground"
        >
          <span>Trusted by 50,000+ builders</span>
          <span className="size-1 rounded-full bg-border" />
          <span>2M+ apps generated</span>
          <span className="hidden sm:inline size-1 rounded-full bg-border" />
          <span className="hidden sm:inline">99.9% uptime</span>
        </motion.div>
      </div>

      {blueprint && (
        <BlueprintPreview blueprint={blueprint} onClose={() => setBlueprint(null)} />
      )}
    </section>
  );
}
