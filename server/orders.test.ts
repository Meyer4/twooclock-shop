import { describe, expect, it } from "vitest";
import { makeOrderRef, OrderError, priceOrder, type CatalogueProduct } from "./orders";

function product(overrides: Partial<CatalogueProduct> = {}): CatalogueProduct {
  return {
    id: "p1",
    slug: "classic",
    collection: "watch",
    name: "Classic",
    priceCents: 10_000_00,
    currency: "MWK",
    colors: '[{"name":"Black","hex":"#000000"}]',
    sizes: "[]",
    stock: null,
    sizeStock: "{}",
    soldOut: false,
    ...overrides,
  };
}

const catalogue = (...items: CatalogueProduct[]) => new Map(items.map((p) => [p.slug, p]));

describe("priceOrder", () => {
  it("prices lines from the catalogue, not from the request", () => {
    const order = priceOrder(catalogue(product()), [{ slug: "classic", qty: 2, color: "Black" }]);
    expect(order.totalCents).toBe(20_000_00);
    expect(order.lines[0]).toMatchObject({ name: "Classic", unitPriceCents: 10_000_00, color: "Black", qty: 2 });
  });

  it("drops a colour that does not exist", () => {
    const order = priceOrder(catalogue(product()), [{ slug: "classic", qty: 1, color: "Hot Pink" }]);
    expect(order.lines[0].color).toBeNull();
  });

  it("has no total when any line has no stated price", () => {
    const order = priceOrder(catalogue(product(), product({ id: "p2", slug: "ask", priceCents: null })), [
      { slug: "classic", qty: 1 },
      { slug: "ask", qty: 1 },
    ]);
    expect(order.totalCents).toBeNull();
  });

  it("rejects an empty cart, unknown product and sold-out product", () => {
    expect(() => priceOrder(catalogue(product()), [])).toThrow(OrderError);
    expect(() => priceOrder(catalogue(product()), [{ slug: "nope", qty: 1 }])).toThrow(OrderError);
    expect(() => priceOrder(catalogue(product({ soldOut: true })), [{ slug: "classic", qty: 1 }])).toThrow(
      /sold out/,
    );
  });

  it("rejects bad quantities", () => {
    for (const qty of [0, -1, 1.5, 11]) {
      expect(() => priceOrder(catalogue(product()), [{ slug: "classic", qty }])).toThrow(OrderError);
    }
  });

  it("requires a valid size when the product has sizes", () => {
    const shoe = product({ slug: "shoe", sizes: '["41","42"]' });
    expect(() => priceOrder(catalogue(shoe), [{ slug: "shoe", qty: 1 }])).toThrow(/Choose a size/);
    expect(() => priceOrder(catalogue(shoe), [{ slug: "shoe", qty: 1, size: "50" }])).toThrow(/Choose a size/);
    expect(priceOrder(catalogue(shoe), [{ slug: "shoe", qty: 1, size: "42" }]).lines[0].size).toBe("42");
  });

  it("enforces per-size stock, including across duplicate lines", () => {
    const shoe = product({ slug: "shoe", sizes: '["41","42"]', sizeStock: '{"41":0,"42":2}' });
    expect(() => priceOrder(catalogue(shoe), [{ slug: "shoe", qty: 1, size: "41" }])).toThrow(/sold out/);
    expect(() => priceOrder(catalogue(shoe), [{ slug: "shoe", qty: 3, size: "42" }])).toThrow(/Only 2 left/);
    expect(() =>
      priceOrder(catalogue(shoe), [
        { slug: "shoe", qty: 2, size: "42" },
        { slug: "shoe", qty: 1, size: "42" },
      ]),
    ).toThrow(/Only 2 left/);
  });

  it("enforces whole-product stock", () => {
    const watch = product({ stock: 1 });
    expect(() => priceOrder(catalogue(watch), [{ slug: "classic", qty: 2 }])).toThrow(/Only 1 left/);
    expect(priceOrder(catalogue(watch), [{ slug: "classic", qty: 1 }]).lines).toHaveLength(1);
  });
});

describe("makeOrderRef", () => {
  it("makes readable, mostly unique references", () => {
    const refs = new Set(Array.from({ length: 200 }, makeOrderRef));
    expect(refs.size).toBeGreaterThan(195);
    for (const ref of refs) expect(ref).toMatch(/^TO-[A-HJ-NP-Z2-9]{6}$/);
  });
});
