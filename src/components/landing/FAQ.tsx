import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqs = [
  {
    q: "Do I need to know how to code?",
    a: "Not at all. Describe what you want and NovaForge generates the entire app. You can edit visually, or drop into the code editor anytime.",
  },
  {
    q: "What can I build?",
    a: "Landing pages, SaaS dashboards, marketing sites, internal tools, portfolios, e-commerce stores — anything React can do.",
  },
  {
    q: "Can I export my code?",
    a: "Yes. Every project is real React + TypeScript. Export to GitHub or download a zip whenever you'd like.",
  },
  {
    q: "How does deployment work?",
    a: "One click pushes your project to a global edge network with SSL, custom domains, and instant rollbacks.",
  },
  {
    q: "Is there a free plan?",
    a: "Yes — the Starter plan is free forever and includes 100 AI credits per month. Upgrade anytime.",
  },
];

export function FAQ() {
  return (
    <section id="faq" className="relative py-32 px-6">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <div className="text-xs uppercase tracking-widest text-primary mb-4">FAQ</div>
          <h2 className="font-display text-4xl md:text-5xl font-bold">
            Questions, <span className="text-gradient">answered</span>
          </h2>
        </div>

        <Accordion type="single" collapsible className="glass rounded-2xl px-6">
          {faqs.map((f, i) => (
            <AccordionItem key={f.q} value={`item-${i}`} className="border-border/50">
              <AccordionTrigger className="text-left font-display text-lg hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
