import { randomInt } from "node:crypto";
import { availableFor } from "../shared/stock";
import { MAX_LINE_QTY } from "../shared/orders";

export class OrderError extends Error {}

export type CatalogueProduct = {
  id: string;
  slug: string;
  collection: string;
  name: string;
  priceCents: number | null;
  currency: string;
  colors: string;
  sizes: string;
  stock: number | null;
  sizeStock: string;
  soldOut: boolean;
};

export type OrderLineInput = {
  slug: string;
  qty: number;
  color?: string | null;
  size?: string | null;
};

export type PricedLine = {
  productId: string;
  slug: string;
  name: string;
  collection: string;
  color: string | null;
  size: string | null;
  qty: number;
  unitPriceCents: number | null;
};

export type PricedOrder = {
  lines: PricedLine[];
  totalCents: number | null;
  currency: string;
};

function parseList<T>(raw: string): T[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Turns what the browser sent into trusted order lines. Names, prices and stock
 * all come from the catalogue — never from the request — and every line is
 * checked against what is actually available.
 */
export function priceOrder(catalogue: ReadonlyMap<string, CatalogueProduct>, inputs: OrderLineInput[]): PricedOrder {
  if (inputs.length === 0) throw new OrderError("Your cart is empty.");

  const lines: PricedLine[] = [];
  const claimed = new Map<string, number>();

  for (const input of inputs) {
    const product = catalogue.get(input.slug);
    if (!product) throw new OrderError("One of the items is no longer available. Please refresh your cart.");
    if (product.soldOut) throw new OrderError(`${product.name} is sold out.`);
    if (!Number.isInteger(input.qty) || input.qty < 1 || input.qty > MAX_LINE_QTY) {
      throw new OrderError(`Choose between 1 and ${MAX_LINE_QTY} of ${product.name}.`);
    }

    const sizes = parseList<string>(product.sizes);
    let size: string | null = null;
    if (sizes.length > 0) {
      if (!input.size || !sizes.includes(input.size)) {
        throw new OrderError(`Choose a size for ${product.name}.`);
      }
      size = input.size;
    }

    const colors = parseList<{ name: string }>(product.colors).map((c) => c.name);
    const color = input.color && colors.includes(input.color) ? input.color : null;

    const claimKey = `${product.id}:${size ?? ""}`;
    const wanted = (claimed.get(claimKey) ?? 0) + input.qty;
    claimed.set(claimKey, wanted);
    const available = availableFor(product, size);
    if (available !== null && wanted > available) {
      const where = size ? ` in size ${size}` : "";
      throw new OrderError(
        available === 0
          ? `${product.name}${where} is sold out.`
          : `Only ${available} left of ${product.name}${where}.`,
      );
    }

    lines.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      collection: product.collection,
      color,
      size,
      qty: input.qty,
      unitPriceCents: product.priceCents,
    });
  }

  const currencies = new Set(lines.map((l) => catalogue.get(l.slug)?.currency ?? "MWK"));
  const allPriced = lines.every((l) => l.unitPriceCents !== null);
  const totalCents =
    allPriced && currencies.size === 1
      ? lines.reduce((sum, l) => sum + (l.unitPriceCents ?? 0) * l.qty, 0)
      : null;

  return { lines, totalCents, currency: [...currencies][0] ?? "MWK" };
}

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A short, readable order reference such as TO-7K2M9Q. */
export function makeOrderRef(): string {
  let out = "";
  for (let i = 0; i < 6; i += 1) out += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `TO-${out}`;
}
