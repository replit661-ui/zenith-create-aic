import { motion } from "framer-motion";

const quotes = [
  {
    quote: "NovaForge shipped our MVP in a weekend. It's like having a senior engineer on tap.",
    name: "Sasha Rivera",
    role: "Founder, Lumen Labs",
  },
  {
    quote: "The visual editor + AI combo is unreal. We replaced three tools with one.",
    name: "Marco Tan",
    role: "Design Lead, Northwind",
  },
  {
    quote: "Our marketing team now ships landing pages without bothering engineering.",
    name: "Priya Shah",
    role: "Head of Growth, Orbit",
  },
  {
    quote: "Generated, customized, and deployed in 12 minutes. I'm never going back.",
    name: "Jules Becker",
    role: "Indie Maker",
  },
];

export function Testimonials() {
  return (
    <section id="testimonials" className="relative py-32 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="text-xs uppercase tracking-widest text-primary mb-4">Loved by builders</div>
          <h2 className="font-display text-4xl md:text-6xl font-bold">
            From idea to <span className="text-gradient">live in minutes</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {quotes.map((q, i) => (
            <motion.figure
              key={q.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="glass rounded-2xl p-8"
            >
              <blockquote className="font-display text-lg md:text-xl leading-snug">
                "{q.quote}"
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <div className="size-10 rounded-full bg-gradient-accent" />
                <div>
                  <div className="text-sm font-medium">{q.name}</div>
                  <div className="text-xs text-muted-foreground">{q.role}</div>
                </div>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
