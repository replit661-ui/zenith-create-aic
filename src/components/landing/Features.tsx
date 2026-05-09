import { motion } from "framer-motion";
import { Brain, Code2, Layers, Palette, Rocket, Users } from "lucide-react";

const features = [
  {
    icon: Brain,
    title: "AI Website Generator",
    desc: "Describe your idea and watch a complete, responsive React app appear in seconds.",
  },
  {
    icon: Palette,
    title: "Visual Editor",
    desc: "Drag, drop, and restyle every element with live preview and undo history.",
  },
  {
    icon: Code2,
    title: "Built-in Code Editor",
    desc: "Monaco-powered IDE with inline AI suggestions, multi-file support, and autosave.",
  },
  {
    icon: Layers,
    title: "Component Marketplace",
    desc: "Thousands of premium blocks — install in one click, customize forever.",
  },
  {
    icon: Rocket,
    title: "One-Click Deploy",
    desc: "Ship to a global edge network with SSL, custom domains, and zero config.",
  },
  {
    icon: Users,
    title: "Realtime Collaboration",
    desc: "Invite teammates, leave comments, and design together — multiplayer first.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative py-32 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-xs uppercase tracking-widest text-primary mb-4"
          >
            Features
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="font-display text-4xl md:text-6xl font-bold leading-tight"
          >
            Everything you need to{" "}
            <span className="text-gradient">build the future</span>
          </motion.h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="group relative glass rounded-2xl p-6 hover:bg-card/60 transition-all"
            >
              <div className="absolute -inset-px bg-gradient-accent rounded-2xl opacity-0 group-hover:opacity-30 blur-md transition-opacity -z-10" />
              <div className="size-12 rounded-xl bg-gradient-primary flex items-center justify-center glow mb-5">
                <f.icon className="size-5 text-primary-foreground" />
              </div>
              <h3 className="font-display text-xl font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
