import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";

const tiers = [
  {
    name: "Starter",
    price: "$0",
    period: "forever",
    desc: "Try NovaForge, no credit card required.",
    features: ["3 projects", "100 AI credits / month", "Community support", "Subdomain hosting"],
    cta: "Start free",
    highlight: false,
  },
  {
    name: "Pro",
    price: "$29",
    period: "/month",
    desc: "For indie hackers and small teams shipping fast.",
    features: ["Unlimited projects", "5,000 AI credits", "Custom domains", "Priority AI models", "Email support"],
    cta: "Go Pro",
    highlight: true,
  },
  {
    name: "Team",
    price: "$99",
    period: "/month",
    desc: "Collaboration and admin tools for growing teams.",
    features: ["Everything in Pro", "20,000 AI credits", "Realtime collaboration", "Role permissions", "SSO + audit logs"],
    cta: "Contact sales",
    highlight: false,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="relative py-32 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="text-xs uppercase tracking-widest text-primary mb-4">Pricing</div>
          <h2 className="font-display text-4xl md:text-6xl font-bold">
            Simple plans, <span className="text-gradient">infinite ideas</span>
          </h2>
          <p className="mt-4 text-muted-foreground">
            Start for free, upgrade when you're ready to scale.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {tiers.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={`relative glass rounded-3xl p-8 flex flex-col ${
                t.highlight ? "ring-1 ring-primary/50 glow-lg" : ""
              }`}
            >
              {t.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-accent text-primary-foreground text-xs font-medium px-3 py-1 rounded-full">
                  Most popular
                </div>
              )}
              <div className="mb-6">
                <div className="font-display text-lg font-semibold">{t.name}</div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-display text-5xl font-bold">{t.price}</span>
                  <span className="text-muted-foreground text-sm">{t.period}</span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{t.desc}</p>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 size-5 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                      <Check className="size-3 text-primary" />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                className={
                  t.highlight
                    ? "bg-gradient-primary text-primary-foreground hover:opacity-90 glow"
                    : "glass hover:bg-card"
                }
                variant={t.highlight ? "default" : "outline"}
              >
                {t.cta}
              </Button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
