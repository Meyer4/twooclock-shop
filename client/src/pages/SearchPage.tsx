import { useMemo, useState } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/_core/trpc";
import { SiteLayout } from "@/components/SiteLayout";
import { ProductGrid, ProductGridSkeleton } from "@/components/ProductCard";
import { ProductFilters } from "@/components/ProductFilters";
import { EMPTY_FILTERS, filterProducts, hasActiveFilters, type ProductFilterState } from "@/lib/filters";
import { usePageTitle } from "@/lib/usePageTitle";
import { cn } from "@/lib/utils";
import { COLLECTION_LABEL, type Product } from "@/lib/shop";

const TABS = ["all", "watch", "shoe", "accessory"] as const;

export default function SearchPage() {
  const initial = new URLSearchParams(useSearch()).get("q") ?? "";
  const settings = trpc.settings.get.useQuery();
  const products = trpc.products.list.useQuery();
  const [filters, setFilters] = useState<ProductFilterState>({ ...EMPTY_FILTERS, q: initial });
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  usePageTitle("Search");

  const list = (products.data ?? []) as Product[];
  const shown = useMemo(
    () => filterProducts(tab === "all" ? list : list.filter((p) => p.collection === tab), filters),
    [list, tab, filters],
  );

  return (
    <SiteLayout>
      <section className="border-b border-border bg-secondary/30">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
          <p className="eyebrow">Find a piece</p>
          <h1 className="mt-3 font-display text-4xl text-foreground sm:text-5xl">Search the shop</h1>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-6 flex flex-wrap gap-1">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "rounded-sm px-3 py-1.5 text-[0.65rem] font-medium uppercase tracking-widest transition-colors",
                tab === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {key === "all" ? "Everything" : COLLECTION_LABEL[key]}
            </button>
          ))}
        </div>

        <ProductFilters
          value={filters}
          onChange={setFilters}
          showStyle={tab === "all" || tab === "watch"}
          resultLabel={products.isLoading ? "Loading…" : `${shown.length} ${shown.length === 1 ? "piece" : "pieces"}`}
        />

        {products.isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : (
          <ProductGrid
            products={shown}
            settings={settings.data}
            emptyTitle={hasActiveFilters(filters) ? "Nothing matches that search" : "Nothing here yet"}
            emptyBody="Try a different word, or message us on WhatsApp and we'll look for it."
          />
        )}
      </section>
    </SiteLayout>
  );
}
