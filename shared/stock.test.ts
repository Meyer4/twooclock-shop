import { describe, expect, it } from "vitest";
import { availableFor, isTracked, parseSizeStock, stockStatus, totalStock } from "./stock";

describe("parseSizeStock", () => {
  it("parses a valid map and floors negatives to zero", () => {
    expect(parseSizeStock('{"42":3,"43":-2}')).toEqual({ "42": 3, "43": 0 });
  });

  it("returns an empty map for junk", () => {
    expect(parseSizeStock(null)).toEqual({});
    expect(parseSizeStock("not json")).toEqual({});
    expect(parseSizeStock("[1,2]")).toEqual({});
    expect(parseSizeStock('{"42":"many"}')).toEqual({});
  });
});

describe("stock tracking", () => {
  it("is untracked when nothing is set", () => {
    const p = { stock: null, sizeStock: "{}" };
    expect(isTracked(p)).toBe(false);
    expect(totalStock(p)).toBeNull();
    expect(availableFor(p, "42")).toBeNull();
    expect(stockStatus(p)).toBe("untracked");
  });

  it("tracks a single quantity", () => {
    expect(totalStock({ stock: 5, sizeStock: "{}" })).toBe(5);
    expect(stockStatus({ stock: 5, sizeStock: "{}" })).toBe("in");
    expect(stockStatus({ stock: 2, sizeStock: "{}" })).toBe("low");
    expect(stockStatus({ stock: 0, sizeStock: "{}" })).toBe("out");
  });

  it("tracks per size and sums the total", () => {
    const p = { stock: null, sizeStock: '{"41":0,"42":2,"43":4}' };
    expect(totalStock(p)).toBe(6);
    expect(availableFor(p, "41")).toBe(0);
    expect(availableFor(p, "43")).toBe(4);
    expect(availableFor(p, "99")).toBe(0);
    expect(availableFor(p)).toBe(6);
    expect(stockStatus(p)).toBe("in");
  });

  it("reports sold out when every size is at zero", () => {
    expect(stockStatus({ stock: null, sizeStock: '{"41":0,"42":0}' })).toBe("out");
  });
});
