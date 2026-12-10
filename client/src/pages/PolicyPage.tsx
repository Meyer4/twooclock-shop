import { Link, useParams } from "wouter";
import { MessageCircle } from "lucide-react";
import { POLICY_FOOTER_ORDER, POLICY_LABEL, POLICY_SLUGS, type PolicySlug } from "@shared/policies";
import { trpc } from "@/_core/trpc";
import { SiteLayout } from "@/components/SiteLayout";
import { RichText } from "@/components/RichText";
import { usePageTitle } from "@/lib/usePageTitle";
import { whatsappLink } from "@/lib/shop";

function isPolicySlug(value: string): value is PolicySlug {
  return (POLICY_SLUGS as readonly string[]).includes(value);
}

export default function PolicyPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const valid = isPolicySlug(slug);
  const page = trpc.policies.get.useQuery({ slug: valid ? slug : "about" }, { enabled: valid });
  const settings = trpc.settings.get.useQuery();
  usePageTitle(valid ? (page.data?.title ?? POLICY_LABEL[slug]) : "Page not found");

  const whatsapp = whatsappLink(settings.data?.phone, "Hello Two O'Clock Watch Store — I have a question.");

  return (
    <SiteLayout>
      <section className="border-b border-border bg-secondary/30">
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-16">
          <p className="eyebrow">Shop information</p>
          <h1 className="mt-3 font-display text-4xl text-foreground sm:text-5xl">
            {valid ? (page.data?.title ?? POLICY_LABEL[slug]) : "Page not found"}
          </h1>
        </div>
      </section>

      <section className="mx-auto grid max-w-3xl gap-12 px-5 py-12 sm:px-8 sm:py-16">
        {!valid || page.isError ? (
          <p className="text-sm text-muted-foreground">We couldn&rsquo;t find that page.</p>
        ) : page.isLoading ? (
          <div className="space-y-3">
            <div className="h-4 w-full animate-pulse rounded bg-muted" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
          </div>
        ) : (
          page.data && <RichText body={page.data.body} />
        )}

        <div className="border-t border-border pt-8">
          <p className="eyebrow">More information</p>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {POLICY_FOOTER_ORDER.filter((s) => s !== slug).map((s) => (
              <li key={s}>
                <Link to={`/policy/${s}`} className="text-muted-foreground transition-colors hover:text-foreground">
                  {POLICY_LABEL[s]}
                </Link>
              </li>
            ))}
          </ul>
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-6 inline-flex items-center gap-2 rounded-sm border border-border px-4 py-2.5 text-[0.7rem] font-medium uppercase tracking-widest text-foreground transition-colors hover:border-brass"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Ask us on WhatsApp
            </a>
          )}
        </div>
      </section>
    </SiteLayout>
  );
}
