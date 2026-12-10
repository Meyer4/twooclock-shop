export const LOW_STOCK_THRESHOLD = 3;
export const MAX_STOCK = 100_000;

export type SizeStock = Record<string, number>;

export type StockFields = {
  stock: number | null;
  sizeStock: string | null | undefined;
};

export type StockStatus = "untracked" | "in" | "low" | "out";

export function parseSizeStock(raw: string | null | undefined): SizeStock {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: SizeStock = {};
    for (const [size, qty] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof qty === "number" && Number.isFinite(qty)) out[size] = Math.max(0, Math.floor(qty));
    }
    return out;
  } catch {
    return {};
  }
}

export function tracksBySize(p: StockFields): boolean {
  return Object.keys(parseSizeStock(p.sizeStock)).length > 0;
}

export function isTracked(p: StockFields): boolean {
  return tracksBySize(p) || (p.stock !== null && p.stock !== undefined);
}

/** Units on hand across all sizes, or null when stock is not tracked. */
export function totalStock(p: StockFields): number | null {
  if (tracksBySize(p)) {
    return Object.values(parseSizeStock(p.sizeStock)).reduce((sum, qty) => sum + qty, 0);
  }
  return p.stock ?? null;
}

/** Units available for one size (or the whole product), or null when untracked. */
export function availableFor(p: StockFields, size?: string | null): number | null {
  if (tracksBySize(p)) {
    if (!size) return totalStock(p);
    return parseSizeStock(p.sizeStock)[size] ?? 0;
  }
  return p.stock ?? null;
}

export function stockStatus(p: StockFields): StockStatus {
  const total = totalStock(p);
  if (total === null) return "untracked";
  if (total <= 0) return "out";
  return total <= LOW_STOCK_THRESHOLD ? "low" : "in";
}
