import { describe, expect, it } from "vitest";
import { EMPTY_FILTERS, filterProducts, hasActiveFilters } from "./filters";
import type { Product } from "./shop";

function p(overrides: Partial<Product>): Product {
  return {
    id: overrides.slug ?? "x",
    slug: "x",
    collection: "watch",
    name: "Piece",
    subtitle: null,
    priceCents: 100_00,
    currency: "MWK",
    description: null,
    imageUrl: null,
    images: "[]",
    colors: "[]",
    sizes: "[]",
    gender: null,
    style: null,
    stock: null,
    sizeStock: "{}",
    views: 0,
    soldOut: false,
    featured: false,
    sortOrder: 0,
    ...overrides,
  };
}

const list = [
  p({ slug: "a", name: "Rolex Style Automatic", priceCents: 500_000_00, gender: "men", style: "analog", colors: '[{"name":"Silver","hex":"#ccc"}]' }),
  p({ slug: "b", name: "Casio Digital", priceCents: 80_000_00, gender: "unisex", style: "digital" }),
  p({ slug: "c", name: "Ladies Dress Watch", priceCents: null, gender: "women", style: "analog", soldOut: true }),
  p({ slug: "d", name: "Sport Watch", priceCents: 120_000_00, style: "sport", stock: 0 }),
];
const slugs = (items: Product[]) => items.map((i) => i.slug);

describe("filterProducts", () => {
  it("returns everything with empty filters", () => {
    expect(slugs(filterProducts(list, EMPTY_FILTERS))).toEqual(["a", "b", "c", "d"]);
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });

  it("searches name and colour, all words must match", () => {
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, q: "silver" }))).toEqual(["a"]);
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, q: "casio digital" }))).toEqual(["b"]);
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, q: "casio rolex" }))).toEqual([]);
  });

  it("filters by gender and style", () => {
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, gender: "women" }))).toEqual(["c"]);
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, style: "analog" }))).toEqual(["a", "c"]);
  });

  it("filters by price range in kwacha and excludes unpriced pieces", () => {
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, minPrice: "100,000" }))).toEqual(["a", "d"]);
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, maxPrice: "100000" }))).toEqual(["b"]);
  });

  it("hides sold-out and zero-stock pieces when asked", () => {
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, inStockOnly: true }))).toEqual(["a", "b"]);
  });

  it("sorts by price with unpriced pieces last", () => {
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, sort: "price-asc" }))).toEqual(["b", "d", "a", "c"]);
    expect(slugs(filterProducts(list, { ...EMPTY_FILTERS, sort: "price-desc" }))).toEqual(["a", "d", "b", "c"]);
  });
});
