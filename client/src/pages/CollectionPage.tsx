import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { SiteLayout } from "@/components/SiteLayout";
import { ProductGrid, ProductGridSkeleton } from "@/components/ProductCard";
import { ProductFilters } from "@/components/ProductFilters";
import { EMPTY_FILTERS, filterProducts, hasActiveFilters, type ProductFilterState } from "@/lib/filters";
import { usePageTitle } from "@/lib/usePageTitle";
import { COLLECTION_LABEL, type Product } from "@/lib/shop";

type Collection = "watch" | "shoe" | "accessory";

const COPY: Record<Collection, { eyebrow: string; title: string; blurb: string }> = {
  watch: {
    eyebrow: "The watch room",
    title: "Watches",
    blurb:
      "Automatic, quartz and dress pieces — chosen for how they wear, not just how they photograph.",
  },
  shoe: {
    eyebrow: "On foot",
    title: "Sneakers",
    blurb: "Jordan, Nike, Crocs and Dr Martens. Tell us your size on WhatsApp and we'll confirm stock.",
  },
  accessory: {
    eyebrow: "The finishing touch",
    title: "Accessories",
    blurb: "Socks, gift sets and the small things that complete a look.",
  },
};

export default function CollectionPage({ collection }: { collection: Collection }) {
  const settings = trpc.settings.get.useQuery();
  const products = trpc.products.list.useQuery({ collection });
  const [filters, setFilters] = useState<ProductFilterState>(EMPTY_FILTERS);
  const copy = COPY[collection];
  usePageTitle(copy.title);

  const list = (products.data ?? []) as Product[];
  const shown = useMemo(() => filterProducts(list, filters), [list, filters]);
  const filtered = hasActiveFilters(filters);

  return (
    <SiteLayout>
      <section className="border-b border-border bg-secondary/30">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1 className="mt-3 font-display text-4xl text-foreground sm:text-5xl">{copy.title}</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">{copy.blurb}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <ProductFilters
          value={filters}
          onChange={setFilters}
          showStyle={collection === "watch"}
          resultLabel={
            products.isLoading
              ? "Loading…"
              : `${shown.length} ${shown.length === 1 ? "piece" : "pieces"}`
          }
        />

        {products.isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : products.isError ? (
          <div className="rounded-sm border border-dashed border-border px-6 py-16 text-center">
            <p className="font-display text-2xl text-foreground">We couldn&rsquo;t load the shop</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Please refresh in a moment, or message us on WhatsApp.
            </p>
          </div>
        ) : (
          <ProductGrid
            products={shown}
            settings={settings.data}
            emptyTitle={filtered ? "Nothing matches those filters" : `No ${COLLECTION_LABEL[collection].toLowerCase()} yet`}
            emptyBody={
              filtered
                ? "Try a different word or widen the price range."
                : "New pieces arrive regularly. Message us on WhatsApp and we'll tell you what's coming in."
            }
          />
        )}
      </section>
    </SiteLayout>
  );
}
