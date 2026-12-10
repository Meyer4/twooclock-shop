import { useEffect, useState } from "react";
import { Link, useParams } from "wouter";
import { ArrowLeft, MessageCircle, Check, ShoppingBag } from "lucide-react";
import { availableFor, stockStatus, totalStock } from "@shared/stock";
import { trpc } from "@/_core/trpc";
import { SiteLayout } from "@/components/SiteLayout";
import { ProductGrid } from "@/components/ProductCard";
import { ImageGallery } from "@/components/ImageGallery";
import { ShareButton } from "@/components/ShareButton";
import { useCart } from "@/lib/cart";
import { usePageTitle } from "@/lib/usePageTitle";
import { cn } from "@/lib/utils";
import {
  COLLECTION_LABEL,
  formatPrice,
  hasPrice,
  productColors,
  productEnquiry,
  productImages,
  productSizes,
  soldOutEnquiry,
  whatsappForCollection,
  whatsappLink,
  type Product,
} from "@/lib/shop";

function useCountView(slug: string) {
  const track = trpc.products.trackView.useMutation();
  const { mutate } = track;
  useEffect(() => {
    if (!slug) return;
    const key = `twoclock.viewed.${slug}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    mutate({ slug });
  }, [slug, mutate]);
}

export default function ProductPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const settings = trpc.settings.get.useQuery();
  const product = trpc.products.bySlug.useQuery({ slug }, { enabled: Boolean(slug) });
  const related = trpc.products.list.useQuery(
    { collection: (product.data?.collection as "watch" | "shoe" | "accessory") ?? "watch" },
    { enabled: Boolean(product.data) },
  );
  const cart = useCart();

  const [activeColor, setActiveColor] = useState(0);
  const [activeSize, setActiveSize] = useState<number | null>(null);
  const [added, setAdded] = useState(false);

  usePageTitle(product.data?.name);
  useCountView(slug);

  const s = settings.data;

  if (product.isLoading) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="grid animate-pulse gap-10 lg:grid-cols-2">
            <div className="product-frame aspect-[4/5] rounded-sm" />
            <div className="space-y-4">
              <div className="h-8 w-2/3 rounded bg-muted" />
              <div className="h-4 w-1/3 rounded bg-muted" />
              <div className="h-24 w-full rounded bg-muted" />
            </div>
          </div>
        </div>
      </SiteLayout>
    );
  }

  if (product.isError || !product.data) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-2xl px-5 py-24 text-center sm:px-8">
          <p className="eyebrow">Not found</p>
          <h1 className="mt-3 font-display text-4xl text-foreground">We can&rsquo;t find that piece</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            It may have sold, or the link may be out of date. Browse the shop instead.
          </p>
          <Link
            to="/watches"
            className="mt-8 inline-flex items-center gap-2 rounded-sm bg-primary px-6 py-3 text-[0.7rem] font-medium uppercase tracking-widest text-primary-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to the shop
          </Link>
        </div>
      </SiteLayout>
    );
  }

  const p = product.data as Product;
  const colors = productColors(p);
  const sizes = productSizes(p);
  const images = productImages(p);
  const color = colors[activeColor]?.name ?? null;
  const size = activeSize !== null ? (sizes[activeSize] ?? null) : null;
  const status = stockStatus(p);
  const soldOut = p.soldOut || status === "out";
  const sizeLeft = availableFor(p, size);
  const needsSize = sizes.length > 0 && size === null;

  const message = soldOut
    ? soldOutEnquiry(p)
    : productEnquiry(p, { color, size });
  const wa = whatsappLink(whatsappForCollection(s, p.collection), message);
  const relatedList = ((related.data ?? []) as Product[]).filter((r) => r.id !== p.id).slice(0, 4);

  function addToCart() {
    if (needsSize || soldOut) return;
    cart.add(
      {
        slug: p.slug,
        name: p.name,
        collection: p.collection,
        imageUrl: p.imageUrl,
        priceCents: p.priceCents,
        currency: p.currency,
        color,
        size,
        maxQty: sizeLeft,
      },
      1,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <Link
          to={`/${p.collection === "watch" ? "watches" : p.collection === "shoe" ? "sneakers" : "accessories"}`}
          className="inline-flex items-center gap-1.5 text-[0.7rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          {COLLECTION_LABEL[p.collection]}
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <ImageGallery images={images} alt={p.name} />

          <div className="flex flex-col">
            <p className="eyebrow">{COLLECTION_LABEL[p.collection]}</p>
            <h1 className="mt-3 font-display text-4xl leading-tight text-foreground sm:text-5xl">{p.name}</h1>
            {p.subtitle && <p className="mt-2 text-sm text-muted-foreground">{p.subtitle}</p>}

            <p className="mt-6 font-display text-3xl text-foreground">
              {hasPrice(p) ? (
                formatPrice(p.priceCents, p.currency)
              ) : (
                <span className="text-2xl text-muted-foreground">Ask us for the price</span>
              )}
            </p>

            <p
              className={cn(
                "mt-3 inline-flex w-fit items-center gap-2 rounded-sm px-3 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest",
                soldOut ? "bg-ink text-paper" : status === "low" ? "bg-brass/15 text-brass" : "bg-secondary text-muted-foreground",
              )}
            >
              {soldOut
                ? "Sold out"
                : status === "low"
                  ? `Only ${totalStock(p)} left`
                  : "Available — we confirm on WhatsApp"}
            </p>

            {p.description && (
              <p className="mt-6 max-w-prose text-sm leading-relaxed text-muted-foreground">{p.description}</p>
            )}

            {colors.length > 0 && (
              <div className="mt-8">
                <p className="eyebrow">Colour</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {colors.map((c, i) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setActiveColor(i)}
                      aria-label={c.name}
                      aria-pressed={activeColor === i}
                      className={cn(
                        "flex items-center gap-2 rounded-sm border px-3 py-2 text-xs transition-colors",
                        activeColor === i
                          ? "border-brass text-foreground"
                          : "border-border text-muted-foreground hover:border-brass/60",
                      )}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full ring-1 ring-inset ring-black/10"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sizes.length > 0 && (
              <div className="mt-6">
                <p className="eyebrow">Size</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {sizes.map((label, i) => {
                    const left = availableFor(p, label);
                    const gone = left === 0;
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={gone}
                        onClick={() => setActiveSize(i)}
                        aria-pressed={activeSize === i}
                        title={gone ? "Sold out in this size" : undefined}
                        className={cn(
                          "min-w-[3rem] rounded-sm border px-3 py-2 text-xs transition-colors",
                          gone && "cursor-not-allowed text-muted-foreground/50 line-through",
                          activeSize === i
                            ? "border-brass text-foreground"
                            : "border-border text-muted-foreground hover:border-brass/60",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                {size !== null && sizeLeft !== null && sizeLeft > 0 && sizeLeft <= 3 && (
                  <p className="mt-2 text-xs text-brass">Only {sizeLeft} left in size {size}</p>
                )}
              </div>
            )}

            <div className="mt-10 space-y-3">
              {!soldOut && (
                <button
                  type="button"
                  onClick={addToCart}
                  disabled={needsSize}
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-6 py-4 text-[0.7rem] font-medium uppercase tracking-widest text-primary-foreground transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {needsSize ? "Choose a size to add to cart" : "Add to cart"}
                </button>
              )}
              {added && (
                <p className="flex items-center justify-center gap-2 text-xs text-foreground" role="status">
                  <Check className="h-3.5 w-3.5 text-brass" />
                  Added.{" "}
                  <Link to="/cart" className="text-brass underline">
                    View cart
                  </Link>
                </p>
              )}
              {wa ? (
                <a
                  href={wa}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={cn(
                    "flex w-full items-center justify-center gap-2 rounded-sm px-6 py-4 text-[0.7rem] font-medium uppercase tracking-widest transition-opacity hover:opacity-85",
                    soldOut
                      ? "bg-primary text-primary-foreground"
                      : "border border-border text-foreground hover:border-brass",
                  )}
                >
                  <MessageCircle className="h-4 w-4" />
                  {soldOut ? "Ask about similar pieces" : "Ask a question on WhatsApp"}
                </a>
              ) : (
                <p className="rounded-sm border border-border px-4 py-3 text-xs text-muted-foreground">
                  WhatsApp is not configured for this collection yet.
                </p>
              )}
              <p className="flex items-center justify-center gap-1.5 text-center text-[0.7rem] text-muted-foreground">
                <Check className="h-3 w-3 shrink-0 text-brass" />
                {soldOut
                  ? "This piece is sold out right now — message us and we will suggest alternatives."
                  : "No online payment — we confirm stock on WhatsApp and arrange collection or delivery."}
              </p>
              <ShareButton
                path={`/product/${p.slug}`}
                title={p.name}
                text={`${p.name} at Two O'Clock Watch Store`}
                className="justify-center pt-2"
                compact
              />
            </div>
          </div>
        </div>

        {relatedList.length > 0 && (
          <section className="mt-20 border-t border-border pt-14">
            <p className="eyebrow">More in {COLLECTION_LABEL[p.collection]}</p>
            <h2 className="mt-2 font-display text-3xl text-foreground">You may also like</h2>
            <div className="rule-brass mt-6 mb-10" />
            <ProductGrid products={relatedList} settings={s} />
          </section>
        )}
      </div>
    </SiteLayout>
  );
}
