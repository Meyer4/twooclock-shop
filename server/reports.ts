import { isRevenue, ORDER_STATUSES, type OrderStatus } from "../shared/orders";
import { stockStatus, totalStock } from "../shared/stock";

export type ReportOrder = {
  id: string;
  status: OrderStatus;
  totalCents: number | null;
  createdAt: Date;
};

export type ReportItem = { orderId: string; name: string; qty: number };

export type ReportProduct = {
  id: string;
  slug: string;
  name: string;
  views: number;
  stock: number | null;
  sizeStock: string;
  soldOut: boolean;
};

export type Report = {
  days: number;
  ordersTotal: number;
  byStatus: Record<OrderStatus, number>;
  openOrders: number;
  revenueCents: number;
  revenueOrdersWithoutPrice: number;
  topSold: Array<{ name: string; qty: number }>;
  topViewed: Array<{ slug: string; name: string; views: number }>;
  needsRestock: Array<{ id: string; name: string; left: number | null; status: "low" | "out" }>;
  soldOutCount: number;
};

export function buildReport(input: {
  orders: ReportOrder[];
  items: ReportItem[];
  products: ReportProduct[];
  days: number;
  now?: Date;
}): Report {
  const now = input.now ?? new Date();
  const since = now.getTime() - input.days * 24 * 60 * 60 * 1000;
  const inPeriod = input.orders.filter((o) => o.createdAt.getTime() >= since);

  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
  let revenueCents = 0;
  let revenueOrdersWithoutPrice = 0;
  for (const order of inPeriod) {
    byStatus[order.status] += 1;
    if (isRevenue(order.status)) {
      if (order.totalCents === null) revenueOrdersWithoutPrice += 1;
      else revenueCents += order.totalCents;
    }
  }

  const liveOrderIds = new Set(inPeriod.filter((o) => o.status !== "cancelled").map((o) => o.id));
  const soldByName = new Map<string, number>();
  for (const item of input.items) {
    if (!liveOrderIds.has(item.orderId)) continue;
    soldByName.set(item.name, (soldByName.get(item.name) ?? 0) + item.qty);
  }

  const needsRestock: Report["needsRestock"] = [];
  for (const p of input.products) {
    const status = stockStatus(p);
    if (status === "low" || status === "out") {
      needsRestock.push({ id: p.id, name: p.name, left: totalStock(p), status });
    }
  }
  needsRestock.sort((a, b) => (a.left ?? 0) - (b.left ?? 0));

  return {
    days: input.days,
    ordersTotal: inPeriod.length,
    byStatus,
    openOrders: byStatus.new + byStatus.confirmed,
    revenueCents,
    revenueOrdersWithoutPrice,
    topSold: [...soldByName].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5),
    topViewed: input.products
      .filter((p) => p.views > 0)
      .sort((a, b) => b.views - a.views)
      .slice(0, 5)
      .map((p) => ({ slug: p.slug, name: p.name, views: p.views })),
    needsRestock,
    soldOutCount: input.products.filter((p) => p.soldOut).length,
  };
}
