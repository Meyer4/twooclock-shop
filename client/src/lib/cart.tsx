import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { MAX_LINE_QTY } from "@shared/orders";

export type CartLine = {
  key: string;
  slug: string;
  name: string;
  collection: "watch" | "shoe" | "accessory";
  imageUrl: string | null;
  priceCents: number | null;
  currency: string;
  color: string | null;
  size: string | null;
  qty: number;
  maxQty: number | null;
};

export type NewCartLine = Omit<CartLine, "key" | "qty">;

interface CartValue {
  lines: CartLine[];
  count: number;
  subtotalCents: number | null;
  add: (line: NewCartLine, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}

const STORAGE_KEY = "twoclock.cart.v1";
const CartContext = createContext<CartValue | null>(null);

export function cartKey(slug: string, color: string | null, size: string | null): string {
  return `${slug}|${color ?? ""}|${size ?? ""}`;
}

function limitFor(maxQty: number | null): number {
  return Math.max(1, Math.min(MAX_LINE_QTY, maxQty ?? MAX_LINE_QTY));
}

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.key === "string" &&
    typeof v.slug === "string" &&
    typeof v.name === "string" &&
    typeof v.collection === "string" &&
    typeof v.qty === "number" &&
    Number.isInteger(v.qty) &&
    v.qty > 0
  );
}

function load(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isCartLine).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Storage can be unavailable (private mode); the cart still works this visit.
    }
  }, [lines]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setLines(load());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((line: NewCartLine, qty = 1) => {
    const key = cartKey(line.slug, line.color, line.size);
    setLines((current) => {
      const existing = current.find((l) => l.key === key);
      const cap = limitFor(line.maxQty);
      if (existing) {
        return current.map((l) =>
          l.key === key ? { ...l, ...line, qty: Math.min(cap, l.qty + qty) } : l,
        );
      }
      return [...current, { ...line, key, qty: Math.min(cap, qty) }].slice(0, 20);
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setLines((current) =>
      current.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(limitFor(l.maxQty), qty)) } : l)),
    );
  }, []);

  const remove = useCallback((key: string) => setLines((current) => current.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartValue>(() => {
    const priced = lines.every((l) => l.priceCents !== null);
    return {
      lines,
      count: lines.reduce((sum, l) => sum + l.qty, 0),
      subtotalCents: priced ? lines.reduce((sum, l) => sum + (l.priceCents ?? 0) * l.qty, 0) : null,
      add,
      setQty,
      remove,
      clear,
    };
  }, [lines, add, setQty, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within <CartProvider>");
  return ctx;
}
