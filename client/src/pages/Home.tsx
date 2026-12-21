import { Link } from "wouter";
import { ArrowRight, MessageCircle, MapPin, Clock } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { SiteLayout } from "@/components/SiteLayout";
import { Testimonials } from "@/components/Testimonials";
import { ProductGrid, ProductGridSkeleton } from "@/components/ProductCard";
import { openingHours, openStatus, whatsappLink, type Product } from "@/lib/shop";

export default function Home() {
  const settings = trpc.settings.get.useQuery();
  const featured = trpc.products.featured.useQuery();
  const watches = trpc.products.list.useQuery({ collection: "watch" });
  const sneakers = trpc.products.list.useQuery({ collection: "shoe" });
  const feed = trpc.social.list.useQuery();

  const s = settings.data;
  const hours = openingHours(s);
  const status = openStatus(hours);
  const featuredList = (featured.data ?? []) as Product[];
  const watchList = (watches.data ?? []) as Product[];
  const sneakerList = (sneakers.data ?? []) as Product[];

  return (
    <SiteLayout>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-2 lg:gap-16">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-3">
              <p className="eyebrow">Lilongwe, Malawi</p>
              {status && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-[0.65rem] font-medium uppercase tracking-widest text-muted-foreground">
                  <span className={status.open ? "h-1.5 w-1.5 rounded-full bg-green-500" : "h-1.5 w-1.5 rounded-full bg-muted-foreground/60"} />
                  {status.label}
                </span>
              )}
            </div>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
              Time, kept
              <br />
              <span className="italic text-brass">beautifully.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
              {s?.tagline ?? "Watches and sneakers, picked with care."} Every piece is chosen by
              hand and priced honestly — message us on WhatsApp and we&rsquo;ll help you find yours.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/watches"
                className="group inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 text-[0.7rem] font-medium uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-85"
              >
                Shop watches
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/sneakers"
                className="inline-flex items-center gap-2 rounded-sm border border-border px-6 py-3 text-[0.7rem] font-medium uppercase tracking-widest text-foreground transition-colors hover:border-brass"
              >
                Shop sneakers
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <li>Order on WhatsApp</li>
              <li>Pickup in Lilongwe</li>
              {(s?.airtelMoneyNumber || s?.mpambaNumber) && <li>Airtel Money &amp; TNM Mpamba</li>}
            </ul>
          </div>

          {/* Hero image: the first featured product, or a quiet placeholder. */}
          <div className="relative">
            <div className="product-frame aspect-[4/5] overflow-hidden rounded-sm sm:aspect-[5/6]">
              {featuredList[0]?.imageUrl ? (
                <img
                  src={featuredList[0].imageUrl}
                  alt={featuredList[0].name}
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <span className="eyebrow text-muted-foreground">Twoclock</span>
                </div>
              )}
            </div>
            {featuredList[0] && (
              <div className="absolute -bottom-4 -left-4 hidden rounded-sm border border-border bg-background px-5 py-4 shadow-sm sm:block">
                <p className="eyebrow text-[0.6rem]">Featured</p>
                <p className="mt-1 font-display text-lg text-foreground">{featuredList[0].name}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Featured ─────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Selected</p>
            <h2 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">
              Featured pieces
            </h2>
          </div>
          <Link
            to="/watches"
            className="hidden items-center gap-1.5 text-[0.7rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground sm:flex"
          >
            View all
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="rule-brass mt-6 mb-10" />

        {featured.isLoading ? (
          <ProductGridSkeleton count={4} />
        ) : (
          <ProductGrid
            products={featuredList.slice(0, 4)}
            settings={s}
            emptyTitle="No featured pieces yet"
            emptyBody="The shop has not marked anything as featured. Browse the full catalogue instead."
          />
        )}
      </section>

      {/* ── Watches ──────────────────────────────────────────────────────── */}
      <section className="border-y border-border bg-secondary/30">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">The watch room</p>
              <h2 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">Watches</h2>
            </div>
            <Link
              to="/watches"
              className="flex items-center gap-1.5 text-[0.7rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
            >
              All watches
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="rule-brass mt-6 mb-10" />
          {watches.isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : (
            <ProductGrid products={watchList.slice(0, 4)} settings={s} />
          )}
        </div>
      </section>

      {/* ── Sneakers ─────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">On foot</p>
            <h2 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">Sneakers</h2>
          </div>
          <Link
            to="/sneakers"
            className="flex items-center gap-1.5 text-[0.7rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
          >
            All sneakers
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="rule-brass mt-6 mb-10" />
        {sneakers.isLoading ? (
          <ProductGridSkeleton count={4} />
        ) : (
          <ProductGrid products={sneakerList.slice(0, 4)} settings={s} />
        )}
      </section>

      {/* ── Feed ─────────────────────────────────────────────────────────── */}
      {feed.data && feed.data.length > 0 && (
        <section className="border-t border-border bg-secondary/30">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow">From the shop</p>
                <h2 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">
                  Latest posts
                </h2>
              </div>
              {s?.instagram && (
                <a
                  href={s.instagram}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center gap-1.5 text-[0.7rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
                >
                  Follow
                  <ArrowRight className="h-3 w-3" />
                </a>
              )}
            </div>
            <div className="rule-brass mt-6 mb-10" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {feed.data.map((post) => (
                <a
                  key={post.id}
                  href={post.permalink ?? s?.instagram ?? "#"}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="group block"
                >
                  <div className="product-frame lift aspect-square overflow-hidden rounded-sm">
                    <img
                      src={post.imageUrl}
                      alt={post.caption ?? "Shop post"}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  </div>
                  {post.caption && (
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {post.caption}
                    </p>
                  )}
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Visit strip ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-8 rounded-sm border border-border bg-card p-8 sm:p-12 md:grid-cols-3">
          <div>
            <MapPin className="h-5 w-5 text-brass" />
            <p className="eyebrow mt-3">Find us</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {s?.address ?? "Glalle Complex, Lilongwe"}
            </p>
          </div>
          <div>
            <Clock className="h-5 w-5 text-brass" />
            <p className="eyebrow mt-3">Opening hours</p>
            <div className="mt-2 space-y-1 text-sm text-muted-foreground">
              {hours.length > 0 ? (
                hours.map((h) => (
                  <p key={h.day}>
                    {h.day}: {h.hours}
                  </p>
                ))
              ) : (
                <p>Message us for current hours.</p>
              )}
            </div>
          </div>
          <div>
            <MessageCircle className="h-5 w-5 text-brass" />
            <p className="eyebrow mt-3">Talk to us</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              The fastest way to buy is WhatsApp — we&rsquo;ll confirm stock and arrange pickup.
            </p>
            <a
              href={whatsappLink(s?.phone, "Hello Twoclock Watch Store — I'd like to ask about a piece.") ?? "#"}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-3 inline-flex items-center gap-1.5 text-[0.7rem] font-medium uppercase tracking-widest text-brass hover:underline"
            >
              Message the shop
              <ArrowRight className="h-3 w-3" />
            </a>
          </div>
        </div>
      </section>
    <Testimonials />
    </SiteLayout>
  );
}
