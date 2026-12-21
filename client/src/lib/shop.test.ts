import { describe, expect, it } from "vitest";
import {
  groupByWhatsapp,
  openStatus,
  orderMessage,
  productEnquiry,
  productImages,
  soldOutEnquiry,
  type Product,
  type Settings,
} from "./shop";

const watch: Product = {
  id: "1",
  slug: "classic-silver",
  collection: "watch",
  name: "Classic Silver",
  subtitle: "Quartz",
  priceCents: 9_980_000,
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
};

describe("productEnquiry", () => {
  it("includes the chosen colour and size", () => {
    const message = productEnquiry(watch, { color: "Black", size: "42" });
    expect(message).toContain("Classic Silver");
    expect(message).toContain("MK 99,800");
    expect(message).toContain("Colour: Black, Size: 42");
  });

  it("includes only what was chosen", () => {
    expect(productEnquiry(watch, { color: "Black" })).toContain("(Colour: Black)");
    expect(productEnquiry(watch, { color: "Black" })).not.toContain("Size");
    expect(productEnquiry(watch, { size: "42" })).toContain("(Size: 42)");
  });

  it("is unchanged when nothing was chosen", () => {
    expect(productEnquiry(watch)).toBe(
      "Hello Twoclock Watch Store — I'm interested in the Classic Silver (Quartz) at MK 99,800. Is it available?",
    );
  });
});

describe("soldOutEnquiry", () => {
  it("asks about alternatives rather than availability", () => {
    const message = soldOutEnquiry({ ...watch, soldOut: true });
    expect(message).toContain("sold out");
    expect(message).toContain("similar");
    expect(message).not.toContain("Is it available?");
  });
});

describe("productImages", () => {
  it("puts the main image first and drops duplicates and blanks", () => {
    expect(productImages({ imageUrl: "/a.jpg", images: '["/b.jpg","/a.jpg",""]' })).toEqual(["/a.jpg", "/b.jpg"]);
    expect(productImages({ imageUrl: null, images: "[]" })).toEqual([]);
    expect(productImages({ imageUrl: null, images: "garbage" })).toEqual([]);
  });
});

const settings = {
  phone: "+265 997 326474",
  whatsappWatches: "+265 996 564 740",
  whatsappShoes: null,
  whatsappAccessories: null,
} as Settings;

describe("groupByWhatsapp", () => {
  it("splits lines by the number that handles each collection", () => {
    const groups = groupByWhatsapp(
      [
        { collection: "watch", name: "W" },
        { collection: "shoe", name: "S" },
        { collection: "accessory", name: "A" },
      ],
      settings,
    );
    expect(groups).toHaveLength(2);
    expect(groups[0].lines.map((l) => l.name)).toEqual(["W"]);
    expect(groups[1].lines.map((l) => l.name)).toEqual(["S", "A"]);
  });
});

describe("orderMessage", () => {
  const lines = [
    { name: "Classic Silver", collection: "watch", color: "Black", size: null, qty: 2, unitPriceCents: 9_980_000 },
    { name: "Air Runner", collection: "shoe", color: null, size: "42", qty: 1, unitPriceCents: null },
  ];

  it("lists every line with choices, totals and the reference", () => {
    const msg = orderMessage(lines, {
      ref: "TO-ABC234",
      customerName: "Mary",
      fulfilment: "delivery",
      deliveryAddress: "Area 47",
      note: "After 5pm",
      totalCents: null,
      currency: "MWK",
      part: { index: 1, of: 2 },
    });
    expect(msg).toContain("order TO-ABC234 (message 1 of 2)");
    expect(msg).toContain("• 2 × Classic Silver (Colour: Black) — MK 199,600");
    expect(msg).toContain("• 1 × Air Runner (Size: 42) — price to confirm");
    expect(msg).toContain("Order total: to be confirmed");
    expect(msg).toContain("Delivery to: Area 47");
    expect(msg).toContain("Name: Mary");
    expect(msg).toContain("Note: After 5pm");
  });

  it("works without a saved reference and for collection", () => {
    const msg = orderMessage(lines.slice(0, 1), { ref: null, fulfilment: "pickup", totalCents: 19_960_000, currency: "MWK" });
    expect(msg).toContain("I'd like to order");
    expect(msg).toContain("I will collect from the shop.");
    expect(msg).toContain("Order total: MK 199,600");
    expect(msg).not.toContain("message 1 of");
  });
});

describe("openStatus", () => {
  const rows = [
    { day: "Monday – Friday", hours: "09:00 – 18:00" },
    { day: "Saturday", hours: "09:00 – 16:00" },
    { day: "Sunday", hours: "Closed" },
  ];

  it("is open during weekday hours in Malawi time", () => {
    expect(openStatus(rows, new Date("2026-12-21T08:00:00Z"))).toEqual({
      open: true,
      label: "Open now · until 18:00",
    });
  });

  it("is closed before opening and after closing", () => {
    expect(openStatus(rows, new Date("2026-12-21T05:00:00Z"))?.label).toBe("Closed · opens 09:00");
    expect(openStatus(rows, new Date("2026-12-21T17:00:00Z"))?.label).toBe("Closed for today");
  });

  it("handles Saturday and a closed Sunday", () => {
    expect(openStatus(rows, new Date("2026-12-19T12:00:00Z"))?.open).toBe(true);
    expect(openStatus(rows, new Date("2026-12-20T09:00:00Z"))).toEqual({ open: false, label: "Closed today" });
  });

  it("returns nothing when there are no hours", () => {
    expect(openStatus([], new Date())).toBeNull();
  });
});
