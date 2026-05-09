import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CTA() {
  return (
    <section className="relative py-32 px-6">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="relative overflow-hidden glass rounded-3xl p-12 md:p-20 text-center"
        >
          <div className="absolute inset-0 bg-gradient-radial opacity-80" />
          <div className="absolute -top-32 -right-32 size-96 rounded-full bg-primary/30 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 size-96 rounded-full bg-accent/30 blur-3xl" />

          <div className="relative">
            <h2 className="font-display text-4xl md:text-6xl font-bold leading-tight">
              Your next product is{" "}
              <span className="text-gradient">one prompt away</span>
            </h2>
            <p className="mt-6 text-muted-foreground max-w-xl mx-auto">
              Join thousands of founders, designers, and engineers building the future with NovaForge.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" className="bg-gradient-primary text-primary-foreground hover:opacity-90 glow gap-2">
                Start building free <ArrowRight className="size-4" />
              </Button>
              <Button size="lg" variant="outline" className="glass">
                Watch demo
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
