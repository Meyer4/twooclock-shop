import { Link } from "wouter";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { stockStatus, totalStock } from "@shared/stock";
import {
  formatPrice,
  productColors,
  productEnquiry,
  whatsappForCollection,
  whatsappLink,
  type Product,
  type Settings,
} from "@/lib/shop";

/** A single product tile. The whole card links to the detail page; the WhatsApp
 *  button is a separate anchor so it does not nest inside the link. */
export function ProductCard({
  product,
  settings,
  priority = false,
}: {
  product: Product;
  settings: Settings | null | undefined;
  priority?: boolean;
}) {
  const colors = productColors(product);
  const wa = whatsappLink(whatsappForCollection(settings, product.collection), productEnquiry(product));

  return (
    <article className="group relative flex flex-col">
      <Link to={`/product/${product.slug}`} className="block">
        <div className="product-frame lift relative aspect-[4/5] overflow-hidden rounded-sm">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span className="eyebrow text-muted-foreground">Photo coming soon</span>
            </div>
          )}

          {product.soldOut && (
            <span className="absolute left-3 top-3 rounded-sm bg-ink/85 px-2 py-1 text-[0.6rem] font-medium uppercase tracking-widest text-paper">
              Sold out
            </span>
          )}
          {product.featured && !product.soldOut && (
            <span className="absolute left-3 top-3 rounded-sm bg-brass px-2 py-1 text-[0.6rem] font-medium uppercase tracking-widest text-paper">
              Featured
            </span>
          )}
        </div>
      </Link>

      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/product/${product.slug}`}>
              <h3 className="line-clamp-2 text-base leading-snug text-foreground transition-colors group-hover:text-brass">
                {product.name}
              </h3>
            </Link>
            {product.subtitle && (
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{product.subtitle}</p>
            )}
          </div>
          <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">
            {formatPrice(product.priceCents, product.currency)}
          </p>
        </div>

        {!product.soldOut && stockStatus(product) === "low" && (
          <p className="mt-1.5 text-[0.7rem] font-medium text-brass">Only {totalStock(product)} left</p>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {colors.slice(0, 4).map((c) => (
              <span
                key={c.name}
                title={c.name}
                aria-label={c.name}
                className="h-3 w-3 rounded-full ring-1 ring-inset ring-black/10"
                style={{ backgroundColor: c.hex }}
              />
            ))}
            {colors.length > 4 && (
              <span className="text-[0.65rem] text-muted-foreground">+{colors.length - 4}</span>
            )}
          </div>

          {wa && !product.soldOut && (
            <a
              href={wa}
              target="_blank"
              rel="noreferrer noopener"
              className={cn(
                "flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1.5",
                "text-[0.65rem] font-medium uppercase tracking-widest text-muted-foreground",
                "transition-colors hover:border-brass hover:text-foreground",
              )}
            >
              <MessageCircle className="h-3 w-3" />
              Enquire
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

/** Responsive product grid with a designed empty state. */
export function ProductGrid({
  products,
  settings,
  emptyTitle = "Nothing here yet",
  emptyBody = "New pieces are added regularly — check back soon, or message us on WhatsApp.",
}: {
  products: Product[];
  settings: Settings | null | undefined;
  emptyTitle?: string;
  emptyBody?: string;
}) {
  if (products.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-border bg-secondary/30 px-6 py-20 text-center">
        <p className="font-display text-2xl text-foreground">{emptyTitle}</p>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {emptyBody}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} settings={settings} priority={i < 4} />
      ))}
    </div>
  );
}

/** Skeleton grid shown while the catalogue loads. */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className="product-frame aspect-[4/5] rounded-sm" />
          <div className="mt-4 h-4 w-3/4 rounded bg-muted" />
          <div className="mt-2 h-3 w-1/2 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
