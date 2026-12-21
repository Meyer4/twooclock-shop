// ── Shop helpers ────────────────────────────────────────────────────────────
// Formatting and link-building shared by every page. Kept out of components so
// the same price renders identically in the grid, the detail page and the feed.

export type ColorOption = { name: string; hex: string };

export type Product = {
  id: string;
  slug: string;
  collection: "watch" | "shoe" | "accessory";
  name: string;
  subtitle: string | null;
  priceCents: number | null;
  currency: string;
  description: string | null;
  imageUrl: string | null;
  images: string; // JSON string of string[] — extra photos after imageUrl
  colors: string; // JSON string of ColorOption[]
  sizes: string; // JSON string of string[]
  gender: string | null;
  style: string | null;
  stock: number | null;
  sizeStock: string; // JSON string of { [size]: quantity }
  views: number;
  soldOut: boolean;
  featured: boolean;
  sortOrder: number;
};

export type SocialPost = {
  id: string;
  platform: string;
  imageUrl: string;
  caption: string | null;
  permalink: string | null;
  sortOrder: number;
};

export type OpeningHours = { day: string; hours: string };

export type Settings = {
  id: string;
  shopName: string;
  tagline: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  whatsappShoes: string | null;
  whatsappWatches: string | null;
  whatsappAccessories: string | null;
  email: string | null;
  hours: string; // JSON string of OpeningHours[]
  hoursConfirmed: boolean;
  instagram: string | null;
  instagramWatches: string | null;
  tiktok: string | null;
  facebook: string | null;
  mapLat: string | null;
  mapLng: string | null;
  airtelMoneyNumber: string | null;
  mpambaNumber: string | null;
  paymentAccountName: string | null;
  paymentNotes: string | null;
  deliveryNotes: string | null;
};

/** Parse a JSON column that may be null or malformed — never throw in render. */
export function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) || typeof parsed === "object" ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

export function productColors(p: Pick<Product, "colors">): ColorOption[] {
  return parseJson<ColorOption[]>(p.colors, []);
}

export function productSizes(p: Pick<Product, "sizes">): string[] {
  return parseJson<string[]>(p.sizes, []);
}

/** Every photo of a product, main image first, without duplicates. */
export function productImages(p: Pick<Product, "imageUrl" | "images">): string[] {
  const extra = parseJson<string[]>(p.images, []).filter((u) => typeof u === "string" && u !== "");
  return [...new Set([...(p.imageUrl ? [p.imageUrl] : []), ...extra])];
}

export function openingHours(s: Pick<Settings, "hours"> | null | undefined): OpeningHours[] {
  return parseJson<OpeningHours[]>(s?.hours, []);
}

export type OpenStatus = { open: boolean; label: string };

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const DAY_SHORT = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function dayIndexes(label: string): number[] {
  const text = label.toLowerCase();
  const found: number[] = [];
  DAY_NAMES.forEach((name, i) => {
    if (text.includes(name) || text.includes(DAY_SHORT[i])) found.push(i);
  });
  if (found.length === 2 && /[–-]|to/.test(text)) {
    const [from, to] = found;
    const range: number[] = [];
    for (let d = from; ; d = (d + 1) % 7) {
      range.push(d);
      if (d === to) break;
    }
    return range;
  }
  return found;
}

function toMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

/** Works out "Open now / Closed" from the hours rows, in Malawi time (UTC+2, no daylight saving). */
export function openStatus(rows: OpeningHours[], now: Date = new Date()): OpenStatus | null {
  if (rows.length === 0) return null;
  const local = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const day = local.getUTCDay();
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const today = rows.find((r) => dayIndexes(r.day).includes(day));
  if (!today) return null;
  const times = today.hours.match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
  if (!times) return { open: false, label: "Closed today" };
  const opens = toMinutes(times[1]);
  const closes = toMinutes(times[2]);
  if (minutes >= opens && minutes < closes) return { open: true, label: `Open now · until ${times[2]}` };
  if (minutes < opens) return { open: false, label: `Closed · opens ${times[1]}` };
  return { open: false, label: "Closed for today" };
}

/**
 * Format a price in the shop's own style: "MK 99,800".
 *
 * Prices are stored in CENTS (minor units) so arithmetic never drifts, but the
 * shop quotes whole kwacha — so we divide by 100 and drop the decimals. MWK has
 * no commonly-used subunit in retail, and showing "MK 99,800.00" would look
 * wrong next to the shop's own Instagram posts.
 */
export function formatPrice(priceCents: number | null | undefined, currency = "MWK"): string {
  if (priceCents === null || priceCents === undefined) return "Ask for price";
  const whole = Math.round(priceCents / 100);
  const grouped = whole.toLocaleString("en-US");
  const prefix = currency === "MWK" ? "MK" : currency;
  return `${prefix} ${grouped}`;
}

/** True when the shop has not stated a price for this piece. */
export function hasPrice(p: Pick<Product, "priceCents">): boolean {
  return p.priceCents !== null && p.priceCents !== undefined;
}

/** A wa.me link with the message pre-filled. Returns null when no number. */
export function whatsappLink(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** The right WhatsApp number for a collection. */
export function whatsappForCollection(s: Settings | null | undefined, collection: string): string | null {
  if (!s) return null;
  if (collection === "watch") return s.whatsappWatches ?? s.phone;
  if (collection === "shoe") return s.whatsappShoes ?? s.phone;
  return s.whatsappAccessories ?? s.phone;
}

export type EnquirySelection = { color?: string | null; size?: string | null };

/** Enquiry message for one product, so the shop knows exactly what the customer
 *  means — including the colour and size they picked on the product page. */
export function productEnquiry(p: Product, selection: EnquirySelection = {}): string {
  const price = hasPrice(p) ? ` at ${formatPrice(p.priceCents, p.currency)}` : "";
  const choices = [
    selection.color ? `Colour: ${selection.color}` : null,
    selection.size ? `Size: ${selection.size}` : null,
  ].filter((part): part is string => part !== null);
  const choiceText = choices.length > 0 ? ` (${choices.join(", ")})` : "";
  return `Hello Twoclock Watch Store — I'm interested in the ${p.name}${
    p.subtitle ? ` (${p.subtitle})` : ""
  }${price}${choiceText}. Is it available?`;
}

/** Message for a product that is sold out: asks about alternatives or a restock
 *  instead of presenting the piece as something that can be ordered now. */
export function soldOutEnquiry(p: Product): string {
  return `Hello Twoclock Watch Store — I saw that the ${p.name} is sold out. Do you have something similar, or will it be restocked?`;
}

export const COLLECTION_LABEL: Record<string, string> = {
  watch: "Watches",
  shoe: "Sneakers",
  accessory: "Accessories",
};

export const COLLECTION_SINGULAR: Record<string, string> = {
  watch: "Watch",
  shoe: "Sneaker",
  accessory: "Accessory",
};

export type OrderLineView = {
  name: string;
  collection: string;
  color: string | null;
  size: string | null;
  qty: number;
  unitPriceCents: number | null;
};

export type OrderMessageOptions = {
  ref: string | null;
  customerName?: string;
  fulfilment: "pickup" | "delivery";
  deliveryAddress?: string;
  note?: string;
  totalCents: number | null;
  currency: string;
  part?: { index: number; of: number };
};

/** Splits order lines by the WhatsApp number that handles each collection. */
export function groupByWhatsapp<T extends { collection: string }>(
  lines: T[],
  settings: Settings | null | undefined,
): Array<{ phone: string | null; lines: T[] }> {
  const groups = new Map<string, { phone: string | null; lines: T[] }>();
  for (const line of lines) {
    const phone = whatsappForCollection(settings, line.collection);
    const key = phone ? phone.replace(/[^\d]/g, "") : "";
    const group = groups.get(key) ?? { phone, lines: [] };
    group.lines.push(line);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function lineLabel(line: Pick<OrderLineView, "color" | "size">): string {
  const parts = [line.color ? `Colour: ${line.color}` : null, line.size ? `Size: ${line.size}` : null].filter(
    (part): part is string => part !== null,
  );
  return parts.length > 0 ? ` (${parts.join(", ")})` : "";
}

/** The WhatsApp message that carries a whole cart, with the order reference. */
export function orderMessage(lines: OrderLineView[], o: OrderMessageOptions): string {
  const head = o.ref ? `Hello Twoclock Watch Store — order ${o.ref}` : "Hello Twoclock Watch Store — I'd like to order";
  const part = o.part && o.part.of > 1 ? ` (message ${o.part.index} of ${o.part.of})` : "";
  const items = lines.map((l) => {
    const price = l.unitPriceCents !== null ? ` — ${formatPrice(l.unitPriceCents * l.qty, o.currency)}` : " — price to confirm";
    return `• ${l.qty} × ${l.name}${lineLabel(l)}${price}`;
  });
  const total = o.totalCents !== null ? `Order total: ${formatPrice(o.totalCents, o.currency)}` : "Order total: to be confirmed";
  const how =
    o.fulfilment === "delivery"
      ? `Delivery to: ${o.deliveryAddress ?? "to be confirmed"}`
      : "I will collect from the shop.";
  return [
    `${head}${part}`,
    "",
    ...items,
    "",
    total,
    how,
    o.customerName ? `Name: ${o.customerName}` : null,
    o.note ? `Note: ${o.note}` : null,
    "",
    "Please confirm availability and how to pay.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

/** Link for sharing a product on WhatsApp (Status or chat). */
export function whatsappShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
