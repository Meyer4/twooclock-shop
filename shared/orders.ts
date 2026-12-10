export const ORDER_STATUSES = ["new", "confirmed", "paid", "collected", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  new: "New",
  confirmed: "Confirmed",
  paid: "Paid",
  collected: "Collected",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const FULFILMENTS = ["pickup", "delivery"] as const;
export type Fulfilment = (typeof FULFILMENTS)[number];

/** Statuses whose goods are committed to the customer, so stock is taken off. */
const COMMITTED: ReadonlySet<OrderStatus> = new Set(["confirmed", "paid", "collected", "delivered"]);

/** Statuses that count as money received. */
const REVENUE: ReadonlySet<OrderStatus> = new Set(["paid", "collected", "delivered"]);

export function isCommitted(status: OrderStatus): boolean {
  return COMMITTED.has(status);
}

export function isRevenue(status: OrderStatus): boolean {
  return REVENUE.has(status);
}

export type StockAction = "deduct" | "restore" | "none";

/** What must happen to stock when an order moves to `next`. */
export function stockActionFor(next: OrderStatus, stockApplied: boolean): StockAction {
  const shouldBeApplied = isCommitted(next);
  if (shouldBeApplied && !stockApplied) return "deduct";
  if (!shouldBeApplied && stockApplied) return "restore";
  return "none";
}

export const MAX_LINE_QTY = 10;
export const MAX_ORDER_LINES = 20;
