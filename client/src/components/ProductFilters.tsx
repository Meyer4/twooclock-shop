import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { EMPTY_FILTERS, hasActiveFilters, type ProductFilterState } from "@/lib/filters";

type Props = {
  value: ProductFilterState;
  onChange: (next: ProductFilterState) => void;
  showStyle?: boolean;
  resultLabel: string;
};

const SELECT =
  "flex h-9 w-full rounded-sm border border-input bg-transparent px-3 py-1 text-sm text-foreground";

export function ProductFilters({ value, onChange, showStyle = false, resultLabel }: Props) {
  const [open, setOpen] = useState(false);
  const set = <K extends keyof ProductFilterState>(key: K, v: ProductFilterState[K]) =>
    onChange({ ...value, [key]: v });
  const active = hasActiveFilters(value);

  return (
    <div className="mb-8 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={value.q}
            onChange={(e) => set("q", e.target.value)}
            placeholder="Search name, colour or style"
            aria-label="Search products"
            className="pl-9"
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex h-9 items-center gap-2 rounded-sm border border-border px-3 text-[0.7rem] font-medium uppercase tracking-widest text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </button>
        <select
          value={value.sort}
          onChange={(e) => set("sort", e.target.value as ProductFilterState["sort"])}
          aria-label="Sort"
          className={`${SELECT} w-auto`}
        >
          <option value="featured">Featured</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="newest-name">Name A–Z</option>
        </select>
      </div>

      {open && (
        <div className="grid gap-4 rounded-sm border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1.5 text-xs text-muted-foreground">
            For
            <select value={value.gender} onChange={(e) => set("gender", e.target.value as ProductFilterState["gender"])} className={SELECT}>
              <option value="">Anyone</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="unisex">Unisex</option>
            </select>
          </label>
          {showStyle && (
            <label className="space-y-1.5 text-xs text-muted-foreground">
              Style
              <select value={value.style} onChange={(e) => set("style", e.target.value as ProductFilterState["style"])} className={SELECT}>
                <option value="">Any style</option>
                <option value="analog">Analog</option>
                <option value="digital">Digital</option>
                <option value="sport">Sport</option>
              </select>
            </label>
          )}
          <label className="space-y-1.5 text-xs text-muted-foreground">
            Lowest price (MK)
            <Input inputMode="numeric" value={value.minPrice} onChange={(e) => set("minPrice", e.target.value)} placeholder="0" />
          </label>
          <label className="space-y-1.5 text-xs text-muted-foreground">
            Highest price (MK)
            <Input inputMode="numeric" value={value.maxPrice} onChange={(e) => set("maxPrice", e.target.value)} placeholder="Any" />
          </label>
          <label className="flex items-center gap-2 self-end text-sm text-foreground">
            <input
              type="checkbox"
              checked={value.inStockOnly}
              onChange={(e) => set("inStockOnly", e.target.checked)}
              className="h-4 w-4 accent-[var(--brass)]"
            />
            Only what&rsquo;s available
          </label>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">{resultLabel}</p>
        {active && (
          <button
            type="button"
            onClick={() => onChange({ ...EMPTY_FILTERS, sort: value.sort })}
            className="flex items-center gap-1 text-xs text-brass hover:underline"
          >
            <X className="h-3 w-3" />
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
