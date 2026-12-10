import { describe, expect, it } from "vitest";
import { isCommitted, isRevenue, stockActionFor } from "./orders";

describe("stockActionFor", () => {
  it("deducts when an order is first committed", () => {
    expect(stockActionFor("confirmed", false)).toBe("deduct");
    expect(stockActionFor("paid", false)).toBe("deduct");
  });

  it("does nothing when already applied and still committed", () => {
    expect(stockActionFor("paid", true)).toBe("none");
    expect(stockActionFor("delivered", true)).toBe("none");
  });

  it("restores when a committed order is cancelled or reopened", () => {
    expect(stockActionFor("cancelled", true)).toBe("restore");
    expect(stockActionFor("new", true)).toBe("restore");
  });

  it("does nothing for an order that never took stock", () => {
    expect(stockActionFor("cancelled", false)).toBe("none");
    expect(stockActionFor("new", false)).toBe("none");
  });
});

describe("status groups", () => {
  it("counts only paid, collected and delivered as revenue", () => {
    expect(isRevenue("paid")).toBe(true);
    expect(isRevenue("collected")).toBe(true);
    expect(isRevenue("delivered")).toBe(true);
    expect(isRevenue("confirmed")).toBe(false);
    expect(isRevenue("new")).toBe(false);
    expect(isRevenue("cancelled")).toBe(false);
  });

  it("commits stock from confirmed onwards", () => {
    expect(isCommitted("new")).toBe(false);
    expect(isCommitted("confirmed")).toBe(true);
    expect(isCommitted("cancelled")).toBe(false);
  });
});
