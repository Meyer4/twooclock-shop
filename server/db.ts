// ── AGENT-OWNED: business data-access ────────────────────────────────────────
// All SQL/ORM lives here so the tRPC procedures stay thin.
//
// The catalogue, feed and settings are SHOP-WIDE: one shop, one owner. There is
// no per-row owner column, so these queries are not filtered by ctx.user.id —
// the write gate is `adminProcedure` in routers.ts, checked server-side.
import { asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { atomic, db, isUniqueViolation, type AppDB } from "./_core/db";
import {
  products,
  socialPosts,
  settings,
  orders,
  orderItems,
  testimonials,
  policyPages,
  media,
} from "../drizzle/schema";
import { stockActionFor, type OrderStatus } from "../shared/orders";
import { makeOrderRef, type PricedLine } from "./orders";

export type ProductRow = typeof products.$inferSelect;
export type SocialPostRow = typeof socialPosts.$inferSelect;
export type SettingsRow = typeof settings.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type TestimonialRow = typeof testimonials.$inferSelect;
export type PolicyPageRow = typeof policyPages.$inferSelect;
export type OrderWithItems = OrderRow & { items: OrderItemRow[] };

// ── Products ────────────────────────────────────────────────────────────────

export async function listProducts(collection?: "watch" | "shoe" | "accessory") {
  const base = db.select().from(products);
  const rows = collection
    ? await base.where(eq(products.collection, collection)).orderBy(asc(products.sortOrder), asc(products.name))
    : await base.orderBy(asc(products.sortOrder), asc(products.name));
  return rows;
}

export async function listFeaturedProducts() {
  return db
    .select()
    .from(products)
    .where(eq(products.featured, true))
    .orderBy(asc(products.sortOrder), asc(products.name));
}

export async function getProductBySlug(slug: string) {
  const [row] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  return row ?? null;
}

export async function createProduct(input: typeof products.$inferInsert) {
  const [row] = await db.insert(products).values(input).returning();
  return row;
}

export async function updateProduct(id: string, patch: Partial<typeof products.$inferInsert>) {
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    return row ?? null;
  }
  const [row] = await db.update(products).set(patch).where(eq(products.id, id)).returning();
  return row ?? null;
}

export async function deleteProduct(id: string) {
  const rows = await db.delete(products).where(eq(products.id, id)).returning({ id: products.id });
  return rows.length > 0;
}

// ── Social feed ─────────────────────────────────────────────────────────────

export async function listSocialPosts() {
  return db.select().from(socialPosts).orderBy(asc(socialPosts.sortOrder), asc(socialPosts.createdAt));
}

export async function createSocialPost(input: typeof socialPosts.$inferInsert) {
  const [row] = await db.insert(socialPosts).values(input).returning();
  return row;
}

export async function deleteSocialPost(id: string) {
  const rows = await db.delete(socialPosts).where(eq(socialPosts.id, id)).returning({ id: socialPosts.id });
  return rows.length > 0;
}

// ── Settings (singleton row, id = 'main') ───────────────────────────────────

export async function getSettings() {
  const [row] = await db.select().from(settings).where(eq(settings.id, "main")).limit(1);
  return row ?? null;
}

export async function updateSettings(patch: Partial<typeof settings.$inferInsert>) {
  if (Object.keys(patch).length === 0) return getSettings();
  const [row] = await db
    .update(settings)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(settings.id, "main"))
    .returning();
  return row ?? null;
}

// ── Product views and stock ─────────────────────────────────────────────────

export async function incrementProductViews(slug: string) {
  await db
    .update(products)
    .set({ views: sql`${products.views} + 1` })
    .where(eq(products.slug, slug));
}

/** Recomputes sold_out from the stock numbers; leaves untracked products alone. */
function syncSoldOut(d: AppDB, productId: string): BatchItem<"pg"> {
  return d
    .update(products)
    .set({
      soldOut: sql`CASE
        WHEN ${products.sizeStock}::jsonb <> '{}'::jsonb
          THEN COALESCE((SELECT SUM(value::int) FROM jsonb_each_text(${products.sizeStock}::jsonb)), 0) <= 0
        WHEN ${products.stock} IS NOT NULL THEN ${products.stock} <= 0
        ELSE ${products.soldOut}
      END`,
    })
    .where(eq(products.id, productId));
}

/** Moves one product's stock by `delta` (negative removes) in a single SQL
 *  statement, so two orders can never overwrite each other's change. */
function adjustStock(d: AppDB, line: { productId: string; size: string | null }, delta: number): BatchItem<"pg"> {
  const bySize = line.size
    ? sql`CASE
        WHEN jsonb_exists(${products.sizeStock}::jsonb, ${line.size})
          THEN jsonb_set(
            ${products.sizeStock}::jsonb,
            ARRAY[${line.size}]::text[],
            to_jsonb(GREATEST((${products.sizeStock}::jsonb ->> ${line.size})::int + ${delta}::int, 0))
          )::text
        ELSE ${products.sizeStock}
      END`
    : sql`${products.sizeStock}`;
  return d
    .update(products)
    .set({
      sizeStock: bySize,
      stock: sql`CASE
        WHEN ${products.stock} IS NULL OR ${products.sizeStock}::jsonb <> '{}'::jsonb THEN ${products.stock}
        ELSE GREATEST(${products.stock} + ${delta}::int, 0)
      END`,
    })
    .where(eq(products.id, line.productId));
}

function nonEmpty<T>(items: T[]): [T, ...T[]] {
  if (items.length === 0) throw new Error("atomic batch needs at least one statement");
  return items as [T, ...T[]];
}

export async function setProductStock(
  id: string,
  stock: number | null,
  sizeStock: Record<string, number>,
  soldOut: boolean | undefined,
) {
  const hasSizes = Object.keys(sizeStock).length > 0;
  const total = hasSizes ? Object.values(sizeStock).reduce((a, b) => a + b, 0) : stock;
  return updateProduct(id, {
    stock: hasSizes ? null : stock,
    sizeStock: JSON.stringify(sizeStock),
    ...(total !== null ? { soldOut: total <= 0 } : soldOut !== undefined ? { soldOut } : {}),
  });
}

// ── Orders ──────────────────────────────────────────────────────────────────

export type NewOrderInput = {
  customerName: string | null;
  customerPhone: string | null;
  fulfilment: "pickup" | "delivery";
  deliveryAddress: string | null;
  note: string | null;
  totalCents: number | null;
  currency: string;
  lines: PricedLine[];
};

export async function createOrder(input: NewOrderInput): Promise<{ id: string; ref: string }> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const id = crypto.randomUUID();
    const ref = makeOrderRef();
    try {
      await atomic((d) =>
        nonEmpty<BatchItem<"pg">>([
          d.insert(orders).values({
            id,
            ref,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            fulfilment: input.fulfilment,
            deliveryAddress: input.deliveryAddress,
            note: input.note,
            totalCents: input.totalCents,
            currency: input.currency,
          }),
          d.insert(orderItems).values(
            input.lines.map((line) => ({
              orderId: id,
              productId: line.productId,
              name: line.name,
              collection: line.collection,
              color: line.color,
              size: line.size,
              qty: line.qty,
              unitPriceCents: line.unitPriceCents,
            })),
          ),
        ]),
      );
      return { id, ref };
    } catch (error) {
      if (!isUniqueViolation(error) || attempt === 3) throw error;
    }
  }
  throw new Error("Could not allocate an order reference.");
}

async function attachItems(rows: OrderRow[]): Promise<OrderWithItems[]> {
  if (rows.length === 0) return [];
  const items = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, rows.map((r) => r.id)));
  return rows.map((row) => ({ ...row, items: items.filter((i) => i.orderId === row.id) }));
}

export async function listOrders(limit = 200): Promise<OrderWithItems[]> {
  const rows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(limit);
  return attachItems(rows);
}

export async function getOrder(id: string): Promise<OrderWithItems | null> {
  const [row] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!row) return null;
  return (await attachItems([row]))[0];
}

export async function listOrdersSince(since: Date) {
  const rows = await db.select().from(orders).where(gte(orders.createdAt, since));
  return attachItems(rows);
}

/** Moves an order to a new status, taking stock off (or putting it back) in the
 *  same atomic unit when the move requires it. */
export async function setOrderStatus(id: string, next: OrderStatus): Promise<OrderWithItems | null> {
  const order = await getOrder(id);
  if (!order) return null;

  const action = stockActionFor(next, order.stockApplied);
  const sign = action === "deduct" ? -1 : 1;
  const stockApplied = action === "deduct" ? true : action === "restore" ? false : order.stockApplied;

  await atomic((d) => {
    const statements: BatchItem<"pg">[] = [];
    if (action !== "none") {
      for (const item of order.items) {
        if (!item.productId) continue;
        statements.push(adjustStock(d, { productId: item.productId, size: item.size }, sign * item.qty));
        statements.push(syncSoldOut(d, item.productId));
      }
    }
    statements.push(
      d.update(orders).set({ status: next, stockApplied, updatedAt: new Date() }).where(eq(orders.id, id)),
    );
    return nonEmpty(statements);
  });

  return getOrder(id);
}

export async function deleteOrder(id: string) {
  const rows = await db.delete(orders).where(eq(orders.id, id)).returning({ id: orders.id });
  return rows.length > 0;
}

export async function getCatalogueBySlugs(slugs: string[]) {
  if (slugs.length === 0) return [];
  return db.select().from(products).where(inArray(products.slug, slugs));
}

// ── Testimonials ────────────────────────────────────────────────────────────

export async function listPublishedTestimonials() {
  return db
    .select()
    .from(testimonials)
    .where(eq(testimonials.published, true))
    .orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt));
}

export async function listAllTestimonials() {
  return db.select().from(testimonials).orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt));
}

export async function createTestimonial(input: typeof testimonials.$inferInsert) {
  const [row] = await db.insert(testimonials).values(input).returning();
  return row;
}

export async function setTestimonialPublished(id: string, published: boolean) {
  const [row] = await db.update(testimonials).set({ published }).where(eq(testimonials.id, id)).returning();
  return row ?? null;
}

export async function deleteTestimonial(id: string) {
  const rows = await db.delete(testimonials).where(eq(testimonials.id, id)).returning({ id: testimonials.id });
  return rows.length > 0;
}

// ── Policy pages ────────────────────────────────────────────────────────────

export async function listPolicyPages() {
  return db.select().from(policyPages).orderBy(asc(policyPages.title));
}

export async function getPolicyPage(slug: string) {
  const [row] = await db.select().from(policyPages).where(eq(policyPages.slug, slug)).limit(1);
  return row ?? null;
}

export async function savePolicyPage(slug: string, title: string, body: string) {
  const [row] = await db
    .insert(policyPages)
    .values({ slug, title, body })
    .onConflictDoUpdate({ target: policyPages.slug, set: { title, body, updatedAt: new Date() } })
    .returning();
  return row;
}

// ── Health ──────────────────────────────────────────────────────────────────

export async function pingDatabase() {
  await db.execute(sql`select 1`);
}


// ── Uploaded photos ─────────────────────────────────────────────────────────
export async function saveMedia(input: { mime: string; dataBase64: string; sizeBytes: number }) {
  const [row] = await db
    .insert(media)
    .values(input)
    .returning({ id: media.id });
  return row;
}

export async function getMedia(id: string) {
  const [row] = await db
    .select({ mime: media.mime, dataBase64: media.dataBase64 })
    .from(media)
    .where(eq(media.id, id))
    .limit(1);
  return row ?? null;
}
