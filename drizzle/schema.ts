import { pgTable, uuid, text, timestamp, index, bigint, integer, boolean } from "drizzle-orm/pg-core";

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM TABLE — managed by the scaffold. The Agent MUST NOT redefine or drop
// the auth columns here; it only ADDS business tables below (DESIGN §5.1).
//
// `password_hash` is LOCAL-auth-only. It is deliberately confined to this table
// and to server/_core/auth.ts — it never appears in SessionUser or any tRPC
// output. A future SsoAuthProvider would leave it null and link identities via
// an external-subject column; business tables keep FK'ing users.id regardless,
// so switching auth providers needs no business-schema change.
// ─────────────────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for SSO-linked users (future)
  name: text("name"),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// SYSTEM TABLE — managed by the scaffold, written by server/_core/storage.ts.
// The Agent MUST NOT redefine, rename or drop it: `_core` inserts into it, so a
// rename breaks `_core`. Rows are created by storageCommit() AFTER the upload
// landed, with size/contentType read back from object storage — never from the
// client — so a row cannot point at an object that does not exist AT COMMIT TIME.
//
// That guarantee can still go stale: the platform's owner-facing storage panel
// can delete the underlying object directly. It has no access to this app's
// database, so it cannot (and does not) delete the matching row here. A row
// existing is therefore NOT a guarantee its object still exists — treat a 404
// from `/app-storage/<key>` as an expected, handle-able case in the UI, not a
// bug. `/app-storage/<key>` is also unauthenticated (no session check), so the
// URL itself is the read capability — never store something there that must
// not leak to anyone who obtains the link.
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Path relative to this app's storage prefix; served at /app-storage/<key>.
    key: text("key").notNull().unique(),
    // Nullable on purpose: a public "contact form with attachment" has no
    // logged-in uploader. set null (not cascade) on user delete — this table is
    // the app's ONLY index of its objects, so deleting the row would
    // permanently lose the ability to find the file.
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),                        // original filename, for display
    size: bigint("size", { mode: "number" }).notNull(),  // bigint: integer caps at ~2.1GB
    contentType: text("content_type"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId), index("files_created_idx").on(t.createdAt)],
);

// ─────────────────────────────────────────────────────────────────────────────
// BUSINESS TABLES
// ─────────────────────────────────────────────────────────────────────────────

// ── Products ────────────────────────────────────────────────────────────────
// Shop-wide catalogue: one shop, one owner. No owner column on purpose — every
// admin sees the same catalogue, and writes are gated by adminProcedure rather
// than by a row owner.
export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    collection: text("collection").notNull(), // 'watch' | 'shoe' | 'accessory'
    name: text("name").notNull(),
    subtitle: text("subtitle"),
    // Nullable on purpose: the shop posts some pieces without a price. A null
    // price means "ask us" and renders as an enquiry prompt — never a guess.
    priceCents: bigint("price_cents", { mode: "number" }),
    currency: text("currency").notNull().default("MWK"),
    description: text("description"),
    imageUrl: text("image_url"),
    colors: text("colors").notNull().default("[]"), // JSON [{name,hex}]
    sizes: text("sizes").notNull().default("[]"), // JSON [string]
    gender: text("gender"), // 'men' | 'women' | 'unisex'
    style: text("style"), // 'analog' | 'digital' | 'sport'
    images: text("images").notNull().default("[]"), // JSON [string] — extra photos after imageUrl
    // Stock. `stock` null + empty `sizeStock` = not tracked (sold-out is manual).
    // `sizeStock` is a JSON map { "42": 3 }; when present it wins over `stock`.
    stock: integer("stock"),
    sizeStock: text("size_stock").notNull().default("{}"),
    views: integer("views").notNull().default(0),
    soldOut: boolean("sold_out").notNull().default(false),
    featured: boolean("featured").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("products_collection_idx").on(t.collection),
    index("products_sort_idx").on(t.sortOrder),
  ],
);

// ── Social feed ─────────────────────────────────────────────────────────────
// Real posts from the shop's own accounts. `permalink` is the original post so
// a visitor can tap through; `imageUrl` is a locally-stored copy of that post's
// own photo (never a generated or stock image).
export const socialPosts = pgTable(
  "social_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    platform: text("platform").notNull().default("instagram"),
    imageUrl: text("image_url").notNull(),
    caption: text("caption"),
    permalink: text("permalink"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("social_posts_sort_idx").on(t.sortOrder)],
);

// ── Shop settings ───────────────────────────────────────────────────────────
// ── Admin registry ────────────────────────────────────────────────────────────
// The SINGLE source of truth for who may open the shop's admin portal.
//
// This table is written ONLY by the separate admin sign-up site (/registry),
// which is itself gated by the owner's OWNER_EMAIL + OWNER_SETUP_PASSWORD. The
// shop's admin portal authenticates against THIS table and nothing else, so an
// account that was not created on the sign-up site cannot get in — there is no
// other code path that grants admin access.
//
// Deliberately separate from `users`: `users` is the platform's auth table and
// is never consulted for admin rights. Keeping the two apart is what makes
// "only accounts I created on the sign-up site" a property of the schema rather
// than a convention someone can forget.
export const adminRegistry = pgTable(
  "admin_registry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    name: text("name"),
    // 'active' | 'revoked'. Revoking keeps the row (and its audit trail) but
    // immediately blocks login — the check runs on every request, not just at
    // login, so a revoked admin loses access on their next click.
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [index("admin_registry_status_idx").on(t.status)],
);

// Exactly one row, id = 'main'. A singleton table rather than a key/value store
// so the shape is typed and the admin form maps 1:1 onto columns.
export const settings = pgTable("settings", {
  id: text("id").primaryKey().default("main"),
  shopName: text("shop_name").notNull(),
  tagline: text("tagline"),
  city: text("city"),
  address: text("address"),
  phone: text("phone"),
  whatsappShoes: text("whatsapp_shoes"),
  whatsappWatches: text("whatsapp_watches"),
  whatsappAccessories: text("whatsapp_accessories"),
  email: text("email"),
  hours: text("hours").notNull().default("[]"), // JSON [{day,hours}]
  hoursConfirmed: boolean("hours_confirmed").notNull().default(false),
  instagram: text("instagram"),
  instagramWatches: text("instagram_watches"),
  tiktok: text("tiktok"),
  facebook: text("facebook"),
  mapLat: text("map_lat"),
  mapLng: text("map_lng"),
  airtelMoneyNumber: text("airtel_money_number"),
  mpambaNumber: text("mpamba_number"),
  paymentAccountName: text("payment_account_name"),
  paymentNotes: text("payment_notes"),
  deliveryNotes: text("delivery_notes"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});


// ── Orders ──────────────────────────────────────────────────────────────────
// Created when a customer sends their cart. The customer finishes the sale on
// WhatsApp; this row is the shop's record of it. Prices are copied from the
// catalogue at order time so later price edits never rewrite history.
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ref: text("ref").notNull().unique(),
    customerName: text("customer_name"),
    customerPhone: text("customer_phone"),
    fulfilment: text("fulfilment").notNull().default("pickup"), // 'pickup' | 'delivery'
    deliveryAddress: text("delivery_address"),
    note: text("note"),
    // 'new' | 'confirmed' | 'paid' | 'collected' | 'delivered' | 'cancelled'
    status: text("status").notNull().default("new"),
    // Null when any line has no stated price ("ask us").
    totalCents: bigint("total_cents", { mode: "number" }),
    currency: text("currency").notNull().default("MWK"),
    // True once this order's quantities have been taken off stock.
    stockApplied: boolean("stock_applied").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("orders_status_idx").on(t.status), index("orders_created_idx").on(t.createdAt)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    collection: text("collection").notNull(),
    color: text("color"),
    size: text("size"),
    qty: integer("qty").notNull().default(1),
    unitPriceCents: bigint("unit_price_cents", { mode: "number" }),
  },
  (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_product_idx").on(t.productId)],
);

// ── Testimonials ────────────────────────────────────────────────────────────
// Real customer words, entered by the owner. Nothing is shown until one exists.
export const testimonials = pgTable(
  "testimonials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    photoUrl: text("photo_url"),
    published: boolean("published").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("testimonials_sort_idx").on(t.sortOrder)],
);

// ── Policy pages ────────────────────────────────────────────────────────────
// Editable shop policies (delivery, returns, warranty, privacy, terms,
// authenticity, about). One row per page, keyed by slug.
export const policyPages = pgTable("policy_pages", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Uploaded photos ─────────────────────────────────────────────────────────
// Product photos added from the admin. Stored as base64 text so the same code
// works on both database drivers; the browser shrinks each photo before upload.
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  mime: text("mime").notNull(),
  dataBase64: text("data_base64").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
