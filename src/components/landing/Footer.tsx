import { Sparkles } from "lucide-react";

export function Footer() {
  return (
    <footer className="relative px-6 py-12 border-t border-border/50">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-lg bg-gradient-accent flex items-center justify-center">
            <Sparkles className="size-3.5 text-primary-foreground" />
          </div>
          <span className="font-display font-bold">
            Nova<span className="text-gradient">Forge</span>
          </span>
        </div>
        <div className="text-sm text-muted-foreground">
          © {new Date().getFullYear()} NovaForge AI. Crafted for builders.
        </div>
        <div className="flex gap-5 text-sm text-muted-foreground">
          <a href="#" className="hover:text-foreground">Privacy</a>
          <a href="#" className="hover:text-foreground">Terms</a>
          <a href="#" className="hover:text-foreground">Twitter</a>
        </div>
      </div>
    </footer>
  );
}
