import { Quote } from "lucide-react";
import { trpc } from "@/_core/trpc";

export function Testimonials() {
  const query = trpc.testimonials.list.useQuery();
  const items = query.data ?? [];
  if (items.length === 0) return null;

  return (
    <section className="border-t border-border bg-secondary/30">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <p className="eyebrow">Kind words</p>
        <h2 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">From our customers</h2>
        <div className="rule-brass mt-6 mb-10" />
        <div className="grid gap-6 md:grid-cols-3">
          {items.map((t) => (
            <figure key={t.id} className="flex flex-col rounded-sm border border-border bg-card p-6">
              <Quote className="h-5 w-5 text-brass" />
              <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-foreground">{t.body}</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                {t.photoUrl && (
                  <img src={t.photoUrl} alt="" loading="lazy" decoding="async" className="h-10 w-10 rounded-full object-cover" />
                )}
                <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{t.authorName}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
