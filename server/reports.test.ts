import { describe, expect, it } from "vitest";
import { buildReport, type ReportOrder, type ReportProduct } from "./reports";

const NOW = new Date("2026-11-30T10:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);

const orders: ReportOrder[] = [
  { id: "a", status: "delivered", totalCents: 100_00, createdAt: daysAgo(2) },
  { id: "b", status: "paid", totalCents: null, createdAt: daysAgo(3) },
  { id: "c", status: "new", totalCents: 50_00, createdAt: daysAgo(1) },
  { id: "d", status: "cancelled", totalCents: 70_00, createdAt: daysAgo(4) },
  { id: "e", status: "delivered", totalCents: 999_00, createdAt: daysAgo(60) },
];

const products: ReportProduct[] = [
  { id: "p1", slug: "one", name: "One", views: 40, stock: 2, sizeStock: "{}", soldOut: false },
  { id: "p2", slug: "two", name: "Two", views: 5, stock: 0, sizeStock: "{}", soldOut: true },
  { id: "p3", slug: "three", name: "Three", views: 0, stock: null, sizeStock: "{}", soldOut: false },
  { id: "p4", slug: "four", name: "Four", views: 12, stock: 20, sizeStock: "{}", soldOut: false },
];

describe("buildReport", () => {
  const report = buildReport({
    orders,
    items: [
      { orderId: "a", name: "One", qty: 2 },
      { orderId: "c", name: "One", qty: 1 },
      { orderId: "c", name: "Four", qty: 1 },
      { orderId: "d", name: "Two", qty: 5 },
      { orderId: "e", name: "Old", qty: 9 },
    ],
    products,
    days: 30,
    now: NOW,
  });

  it("counts only orders inside the period", () => {
    expect(report.ordersTotal).toBe(4);
    expect(report.byStatus).toMatchObject({ delivered: 1, paid: 1, new: 1, cancelled: 1 });
  });

  it("sums revenue from paid, collected and delivered orders only", () => {
    expect(report.revenueCents).toBe(100_00);
    expect(report.revenueOrdersWithoutPrice).toBe(1);
  });

  it("counts open orders", () => {
    expect(report.openOrders).toBe(1);
  });

  it("ranks sold items excluding cancelled and out-of-period orders", () => {
    expect(report.topSold).toEqual([
      { name: "One", qty: 3 },
      { name: "Four", qty: 1 },
    ]);
  });

  it("ranks viewed products and skips unviewed ones", () => {
    expect(report.topViewed.map((p) => p.slug)).toEqual(["one", "four", "two"]);
  });

  it("lists low and sold-out tracked products, lowest first", () => {
    expect(report.needsRestock).toEqual([
      { id: "p2", name: "Two", left: 0, status: "out" },
      { id: "p1", name: "One", left: 2, status: "low" },
    ]);
    expect(report.soldOutCount).toBe(1);
  });
});
