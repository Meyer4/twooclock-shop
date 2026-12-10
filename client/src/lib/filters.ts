import { availableFor, totalStock } from "@shared/stock";
import { productColors, type Product } from "./shop";

export type SortKey = "featured" | "price-asc" | "price-desc" | "newest-name";

export type ProductFilterState = {
  q: string;
  gender: "" | "men" | "women" | "unisex";
  style: "" | "analog" | "digital" | "sport";
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
  sort: SortKey;
};

export const EMPTY_FILTERS: ProductFilterState = {
  q: "",
  gender: "",
  style: "",
  minPrice: "",
  maxPrice: "",
  inStockOnly: false,
  sort: "featured",
};

export function hasActiveFilters(f: ProductFilterState): boolean {
  return (
    f.q.trim() !== "" ||
    f.gender !== "" ||
    f.style !== "" ||
    f.minPrice !== "" ||
    f.maxPrice !== "" ||
    f.inStockOnly
  );
}

function kwacha(value: string): number | null {
  const digits = value.replace(/[^\d.]/g, "");
  if (digits === "") return null;
  const n = Number(digits);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

function haystack(p: Product): string {
  return [p.name, p.subtitle, p.description, p.style, p.gender, ...productColors(p).map((c) => c.name)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function isPurchasable(p: Product): boolean {
  if (p.soldOut) return false;
  const total = totalStock(p);
  return total === null || total > 0;
}

export function filterProducts(list: Product[], f: ProductFilterState): Product[] {
  const terms = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const min = kwacha(f.minPrice);
  const max = kwacha(f.maxPrice);

  const out = list.filter((p) => {
    if (terms.length > 0) {
      const text = haystack(p);
      if (!terms.every((t) => text.includes(t))) return false;
    }
    if (f.gender && p.gender !== f.gender) return false;
    if (f.style && p.style !== f.style) return false;
    if (min !== null && (p.priceCents === null || p.priceCents < min)) return false;
    if (max !== null && (p.priceCents === null || p.priceCents > max)) return false;
    if (f.inStockOnly && !isPurchasable(p)) return false;
    return true;
  });

  const byPrice = (a: Product, b: Product, dir: 1 | -1) => {
    if (a.priceCents === null && b.priceCents === null) return 0;
    if (a.priceCents === null) return 1;
    if (b.priceCents === null) return -1;
    return (a.priceCents - b.priceCents) * dir;
  };
  if (f.sort === "price-asc") out.sort((a, b) => byPrice(a, b, 1));
  if (f.sort === "price-desc") out.sort((a, b) => byPrice(a, b, -1));
  if (f.sort === "newest-name") out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export { availableFor };
