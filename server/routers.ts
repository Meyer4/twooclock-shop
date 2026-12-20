// ── AGENT-OWNED: tRPC API surface ─────────────────────────────────────────────
// Access levels:
//   publicProcedure      — anyone (the shop is public)
//   adminProcedure       — a live row in `admin_registry` (see admin-trpc.ts)
//
// The catalogue, feed and settings are shop-wide: everyone reads, only a
// registry admin writes. There is no per-row owner, so the gate is the
// procedure, not a WHERE clause.
//
// ── The security model, in one paragraph ──
// Admin rights come from `admin_registry` and nowhere else. That table is
// written only by `auth.signup`, which requires the owner secrets. So the set
// of people who can open the admin portal is exactly the set of accounts the
// owner created on the sign-up site. A random email + random password is
// rejected at login (no row) and at signup (secrets do not match). There is no
// public signup, no `users.role` promotion, and no code path that mints an
// admin without the owner secrets.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure } from "./_core/trpc";
import { adminProcedure, maybeAdminProcedure } from "./admin-trpc";
import {
  AdminAuthError,
  AdminEmailTakenError,
  createAdminAccount,
  endAdminSession,
  listAdminAccounts,
  matchesOwner,
  ownerSecrets,
  setAdminStatus,
  startAdminSession,
  verifyAdminCredentials,
} from "./admin-auth";
import * as q from "./db";
import type { products } from "../drizzle/schema";
import { hit, reset, clientIp, LIMITS } from "./rate-limit";
import { OrderError, priceOrder } from "./orders";
import { buildReport } from "./reports";
import { MAX_PHOTO_BASE64_CHARS, MAX_PHOTO_BYTES, detectPhotoMime, mediaUrl } from "../shared/media";
import {
  FULFILMENTS,
  MAX_LINE_QTY,
  MAX_ORDER_LINES,
  ORDER_STATUSES,
  type OrderStatus,
} from "../shared/orders";
import { POLICY_SLUGS } from "../shared/policies";
import { MAX_STOCK, totalStock } from "../shared/stock";
import {
  cleanText,
  cleanMultiline,
  cleanSlug,
  cleanColors,
  cleanSizes,
  cleanHours,
  safeUrl,
} from "./sanitize";

// ── Admin auth ────────────────────────────────────────────────────────────────

const MIN_ADMIN_PASSWORD_LENGTH = 10;
const MAX_EXTRA_IMAGES = 8;

const ownerCredentials = z.object({
  ownerEmail: z.string().email().max(200),
  ownerPassword: z.string().min(1).max(200),
});

/** Rate-limits and verifies the owner secrets. Every owner-gated operation goes
 *  through here so none of them can be used to guess the owner password. */
async function requireOwner(
  ctx: { c: { req: { raw: { headers: { get(name: string): string | null | undefined } } } } },
  creds: z.infer<typeof ownerCredentials>,
): Promise<void> {
  const ip = clientIp(ctx.c.req.raw.headers);
  const ipKey = `owner:ip:${ip}`;
  const gates = [
    hit(ipKey, LIMITS.ownerPerIp.limit, LIMITS.ownerPerIp.windowMs),
    hit("owner:global", LIMITS.ownerGlobal.limit, LIMITS.ownerGlobal.windowMs),
  ];
  for (const result of gates) {
    if (!result.allowed) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: `Too many attempts. Try again in ${Math.ceil(result.retryAfterSeconds / 60)} minutes.`,
      });
    }
  }

  let ok = false;
  try {
    ok = await matchesOwner(creds.ownerEmail, creds.ownerPassword);
  } catch {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Owner setup is not configured." });
  }
  if (!ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Those owner credentials are not correct." });
  reset(ipKey);
}

const authRouter = router({
  /** The signed-in admin, or null. Re-reads the registry row, so a revoked
   *  admin is reported as signed out on the next poll. */
  me: maybeAdminProcedure.query(({ ctx }) => ctx.admin),

  /** Whether the owner secrets are configured at all. The sign-up site uses
   *  this to explain itself instead of failing with a 500 when they are unset. */
  setupState: publicProcedure.query(async () => {
    try {
      await ownerSecrets();
      return { configured: true };
    } catch {
      return { configured: false };
    }
  }),

  /**
   * Create an admin account. This is the ONLY way a row enters `admin_registry`.
   *
   * Requires BOTH owner secrets. Without them it is a 401 and nothing is
   * written — which is what makes the sign-up site safe to leave reachable:
   * a stranger who finds it cannot mint themselves an admin.
   */
  createAdmin: publicProcedure
    .input(
      z.object({
        ownerEmail: z.string().email().max(200),
        ownerPassword: z.string().min(1).max(200),
        email: z.string().email().max(200),
        password: z.string().min(MIN_ADMIN_PASSWORD_LENGTH).max(200),
        name: z.string().max(120).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const ip = clientIp(ctx.c.req.raw.headers);
      const gate = hit(`admin-signup:${ip}`, LIMITS.signupPerIp.limit, LIMITS.signupPerIp.windowMs);
      if (!gate.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many attempts. Try again in ${Math.ceil(gate.retryAfterSeconds / 60)} minutes.`,
        });
      }

      // Gate 1: the owner secrets. Checked BEFORE anything is written.
      let ownerOk = false;
      try {
        ownerOk = await matchesOwner(input.ownerEmail, input.ownerPassword);
      } catch {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "Owner setup is not configured yet. Set OWNER_EMAIL and OWNER_SETUP_PASSWORD under Web Admin → Secrets.",
        });
      }
      if (!ownerOk) {
        // One message for both halves — never reveal which was wrong.
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Those owner credentials are not correct.",
        });
      }

      // Gate 2: create the registry row.
      let admin;
      try {
        admin = await createAdminAccount(input.email, input.password, input.name);
      } catch (e) {
        if (e instanceof AdminEmailTakenError) {
          throw new TRPCError({ code: "CONFLICT", message: e.message });
        }
        throw e;
      }

      // Sign the new admin straight in — they just proved the owner secrets.
      await startAdminSession(ctx.c, admin.id);
      return admin;
    }),

  /**
   * Public sign-up is CLOSED. This procedure exists only so the platform's
   * `_core/useAuth.tsx` (which types a `signup` mutation) still compiles; it
   * refuses unconditionally and writes nothing.
   *
   * Admin accounts are created by `createAdmin` above, which requires the owner
   * secrets. There is deliberately no input shape here that could ever succeed.
   */
  signup: publicProcedure
    .input(
      z.object({
        email: z.string().max(200).optional(),
        password: z.string().max(200).optional(),
        name: z.string().max(120).optional(),
      }),
    )
    .mutation(() => {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Public sign-up is closed. Admin accounts are created on the admin sign-up site.",
      });
    }),

  login: publicProcedure
    .input(z.object({ email: z.string().email().max(200), password: z.string().max(200) }))
    .mutation(async ({ ctx, input }) => {
      const ip = clientIp(ctx.c.req.raw.headers);
      const emailKey = input.email.trim().toLowerCase();

      // Two independent budgets: one machine, and one account across machines.
      const ipGate = hit(`admin-login:ip:${ip}`, LIMITS.loginPerIp.limit, LIMITS.loginPerIp.windowMs);
      if (!ipGate.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many attempts. Try again in ${Math.ceil(ipGate.retryAfterSeconds / 60)} minutes.`,
        });
      }
      const emailGate = hit(`admin-login:email:${emailKey}`, LIMITS.loginPerEmail.limit, LIMITS.loginPerEmail.windowMs);
      if (!emailGate.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many attempts for this account. Try again in ${Math.ceil(emailGate.retryAfterSeconds / 60)} minutes.`,
        });
      }

      try {
        const admin = await verifyAdminCredentials(emailKey, input.password);
        reset(`admin-login:ip:${ip}`);
        reset(`admin-login:email:${emailKey}`);
        await startAdminSession(ctx.c, admin.id);
        return admin;
      } catch (e) {
        if (e instanceof AdminAuthError) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        }
        throw e;
      }
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await endAdminSession(ctx.c);
    return { ok: true };
  }),

  /** The registry, for the sign-up site's "who has access" list. Owner-gated and
   *  deliberately a MUTATION: it is sent as a POST body, so the owner password
   *  never lands in a URL, browser history, server log or the query cache. */
  list: publicProcedure.input(ownerCredentials).mutation(async ({ ctx, input }) => {
    await requireOwner(ctx, input);
    return listAdminAccounts();
  }),

  /** Revoke or restore a registry account. Owner-gated and rate-limited. */
  setStatus: publicProcedure
    .input(
      ownerCredentials.extend({
        id: z.string().uuid(),
        status: z.enum(["active", "revoked"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await requireOwner(ctx, input);
      const changed = await setAdminStatus(input.id, input.status);
      if (!changed) throw new TRPCError({ code: "NOT_FOUND", message: "No such admin account." });
      return { ok: true };
    }),
});

// ── Catalogue (public read, admin write) ──────────────────────────────────────

const collectionEnum = z.enum(["watch", "shoe", "accessory"]);

const stockQty = z.number().int().min(0).max(MAX_STOCK);

const productInput = z.object({
  slug: z.string().min(1).max(80),
  collection: collectionEnum,
  name: z.string().min(1).max(160),
  subtitle: z.string().max(200).nullish(),
  priceCents: z.number().int().min(0).max(1_000_000_000_00).nullish(),
  currency: z.string().max(8).optional(),
  description: z.string().max(5000).nullish(),
  imageUrl: z.string().max(2000).nullish(),
  images: z.array(z.string().max(2000)).max(MAX_EXTRA_IMAGES).optional(),
  colors: z.array(z.object({ name: z.string(), hex: z.string() })).max(20).optional(),
  sizes: z.array(z.string()).max(40).optional(),
  gender: z.enum(["men", "women", "unisex"]).nullish(),
  style: z.enum(["analog", "digital", "sport"]).nullish(),
  stock: stockQty.nullish(),
  sizeStock: z.record(z.string().max(30), stockQty).optional(),
  soldOut: z.boolean().optional(),
  featured: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

type ProductInput = z.infer<typeof productInput>;
type ProductInsert = typeof products.$inferInsert;

function badRequest(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

function cleanSizeStock(input: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [rawSize, qty] of Object.entries(input).slice(0, 40)) {
    const size = cleanText(rawSize, 30);
    if (size) out[size] = qty;
  }
  return out;
}

/** Turns validated input into DB columns, sanitising every free-text and URL
 *  field on the way. Only keys the caller supplied are returned, so a partial
 *  update can never reset a field it did not mention. A rejected URL is a
 *  BAD_REQUEST, not a silent drop — the admin needs to know it was refused. */
function productColumns(input: Partial<ProductInput>): Partial<ProductInsert> {
  const out: Partial<ProductInsert> = {};

  if (input.slug !== undefined) {
    const slug = cleanSlug(input.slug);
    if (!slug) badRequest("Slug must contain letters or numbers.");
    out.slug = slug;
  }
  if (input.collection !== undefined) out.collection = input.collection;
  if (input.name !== undefined) {
    const name = cleanText(input.name, 160);
    if (!name) badRequest("Name is required.");
    out.name = name;
  }
  if (input.subtitle !== undefined) out.subtitle = cleanText(input.subtitle, 200);
  if (input.priceCents !== undefined) out.priceCents = input.priceCents ?? null;
  if (input.currency !== undefined) out.currency = input.currency;
  if (input.description !== undefined) out.description = cleanMultiline(input.description, 5000);

  if (input.imageUrl !== undefined) {
    const imageUrl = input.imageUrl ? safeUrl(input.imageUrl) : null;
    if (input.imageUrl && !imageUrl) badRequest("Image URL must be an http(s) link or a path starting with /.");
    out.imageUrl = imageUrl;
  }
  if (input.images !== undefined) {
    const urls: string[] = [];
    for (const raw of input.images) {
      if (!raw.trim()) continue;
      const url = safeUrl(raw);
      if (!url) badRequest("Every extra photo must be an http(s) link or a path starting with /.");
      urls.push(url);
    }
    out.images = JSON.stringify(urls);
  }
  if (input.colors !== undefined) out.colors = JSON.stringify(cleanColors(input.colors));
  if (input.sizes !== undefined) out.sizes = JSON.stringify(cleanSizes(input.sizes));
  if (input.gender !== undefined) out.gender = input.gender ?? null;
  if (input.style !== undefined) out.style = input.style ?? null;

  if (input.stock !== undefined) out.stock = input.stock ?? null;
  if (input.sizeStock !== undefined) out.sizeStock = JSON.stringify(cleanSizeStock(input.sizeStock));
  if (input.soldOut !== undefined) out.soldOut = input.soldOut;
  if (input.featured !== undefined) out.featured = input.featured;
  if (input.sortOrder !== undefined) out.sortOrder = input.sortOrder;

  const total = totalStock({ stock: out.stock ?? null, sizeStock: out.sizeStock });
  if (total !== null) out.soldOut = total <= 0;
  return out;
}

const productsRouter = router({
  list: publicProcedure
    .input(z.object({ collection: collectionEnum.optional() }).optional())
    .query(({ input }) => q.listProducts(input?.collection)),

  featured: publicProcedure.query(() => q.listFeaturedProducts()),

  bySlug: publicProcedure
    .input(z.object({ slug: z.string().min(1).max(80) }))
    .query(async ({ input }) => {
      const row = await q.getProductBySlug(input.slug);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such product." });
      return row;
    }),

  /** Counts one visit to a product page. Throttled per visitor and product so a
   *  refresh loop cannot inflate the numbers. */
  trackView: publicProcedure
    .input(z.object({ slug: z.string().min(1).max(80) }))
    .mutation(async ({ ctx, input }) => {
      const key = `view:${clientIp(ctx.c.req.raw.headers)}:${input.slug}`;
      if (hit(key, LIMITS.viewPerProduct.limit, LIMITS.viewPerProduct.windowMs).allowed) {
        await q.incrementProductViews(input.slug);
      }
      return { ok: true };
    }),

  create: adminProcedure
    .input(productInput)
    .mutation(({ input }) => q.createProduct({ currency: "MWK", ...productColumns(input) } as ProductInsert)),

  update: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        patch: productInput.omit({ stock: true, sizeStock: true }).partial(),
      }),
    )
    .mutation(async ({ input }) => {
      const row = await q.updateProduct(input.id, productColumns(input.patch));
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such product." });
      return row;
    }),

  /** Price-only update. Separate from `update` on purpose: the admin portal's
   *  inline price editor sends just this, so a typo in another field cannot
   *  ride along with a price change. `priceCents: null` clears the price back
   *  to "ask us" — which is a real state for this shop, not an error. */
  setPrice: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        priceCents: z.number().int().min(0).max(1_000_000_000_00).nullable(),
      }),
    )
    .mutation(async ({ input }) => {
      const row = await q.updateProduct(input.id, { priceCents: input.priceCents });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such product." });
      return row;
    }),

  /** Sets stock counts. A product with per-size counts is tracked by size; with
   *  neither it goes back to manual sold-out. Sold-out follows the numbers. */
  setStock: adminProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        stock: stockQty.nullable(),
        sizeStock: z.record(z.string().max(30), stockQty).default({}),
      }),
    )
    .mutation(async ({ input }) => {
      const row = await q.setProductStock(input.id, input.stock, cleanSizeStock(input.sizeStock), false);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such product." });
      return row;
    }),

  /** One-tap sold-out switch for products whose stock is not counted. */
  setSoldOut: adminProcedure
    .input(z.object({ id: z.string().uuid(), soldOut: z.boolean() }))
    .mutation(async ({ input }) => {
      const row = await q.updateProduct(input.id, { soldOut: input.soldOut });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such product." });
      return row;
    }),

  remove: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const ok = await q.deleteProduct(input.id);
      if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "No such product." });
      return { ok: true };
    }),
});

// ── Orders ────────────────────────────────────────────────────────────────────

const orderStatusEnum = z.enum(ORDER_STATUSES);

const ordersRouter = router({
  /** A customer sends their cart. Names, prices and stock are re-read from the
   *  catalogue here — nothing the browser says about money is trusted. */
  create: publicProcedure
    .input(
      z.object({
        customerName: z.string().max(120).optional(),
        customerPhone: z.string().max(40).optional(),
        fulfilment: z.enum(FULFILMENTS),
        deliveryAddress: z.string().max(400).optional(),
        note: z.string().max(1000).optional(),
        items: z
          .array(
            z.object({
              slug: z.string().min(1).max(80),
              qty: z.number().int().min(1).max(MAX_LINE_QTY),
              color: z.string().max(60).nullish(),
              size: z.string().max(30).nullish(),
            }),
          )
          .min(1)
          .max(MAX_ORDER_LINES),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const gate = hit(`order:${clientIp(ctx.c.req.raw.headers)}`, LIMITS.orderPerIp.limit, LIMITS.orderPerIp.windowMs);
      if (!gate.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many orders from this connection. Try again in ${Math.ceil(gate.retryAfterSeconds / 60)} minutes, or message us on WhatsApp.`,
        });
      }

      const deliveryAddress = cleanMultiline(input.deliveryAddress, 400);
      if (input.fulfilment === "delivery" && !deliveryAddress) {
        badRequest("Please enter a delivery address, or choose collection from the shop.");
      }

      const rows = await q.getCatalogueBySlugs([...new Set(input.items.map((i) => i.slug))]);
      let priced;
      try {
        priced = priceOrder(new Map(rows.map((r) => [r.slug, r])), input.items);
      } catch (error) {
        if (error instanceof OrderError) badRequest(error.message);
        throw error;
      }

      const order = await q.createOrder({
        customerName: cleanText(input.customerName, 120),
        customerPhone: cleanText(input.customerPhone, 40),
        fulfilment: input.fulfilment,
        deliveryAddress: input.fulfilment === "delivery" ? deliveryAddress : null,
        note: cleanMultiline(input.note, 1000),
        totalCents: priced.totalCents,
        currency: priced.currency,
        lines: priced.lines,
      });

      return {
        ref: order.ref,
        totalCents: priced.totalCents,
        currency: priced.currency,
        lines: priced.lines.map((l) => ({
          name: l.name,
          collection: l.collection,
          color: l.color,
          size: l.size,
          qty: l.qty,
          unitPriceCents: l.unitPriceCents,
        })),
      };
    }),

  list: adminProcedure.query(() => q.listOrders()),

  setStatus: adminProcedure
    .input(z.object({ id: z.string().uuid(), status: orderStatusEnum }))
    .mutation(async ({ input }) => {
      const row = await q.setOrderStatus(input.id, input.status);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such order." });
      return row;
    }),

  remove: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const order = await q.getOrder(input.id);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "No such order." });
      if (order.stockApplied) {
        badRequest("Cancel this order first so its stock is put back, then delete it.");
      }
      await q.deleteOrder(input.id);
      return { ok: true };
    }),
});

const reportsRouter = router({
  summary: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }).default({ days: 30 }))
    .query(async ({ input }) => {
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
      const [recent, catalogue] = await Promise.all([q.listOrdersSince(since), q.listProducts()]);
      return buildReport({
        orders: recent.map((o) => ({
          id: o.id,
          status: o.status as OrderStatus,
          totalCents: o.totalCents,
          createdAt: o.createdAt,
        })),
        items: recent.flatMap((o) => o.items.map((i) => ({ orderId: o.id, name: i.name, qty: i.qty }))),
        products: catalogue,
        days: input.days,
      });
    }),
});

// ── Testimonials (public read of published, admin write) ──────────────────────

const testimonialsRouter = router({
  list: publicProcedure.query(() => q.listPublishedTestimonials()),
  listAll: adminProcedure.query(() => q.listAllTestimonials()),

  create: adminProcedure
    .input(
      z.object({
        authorName: z.string().min(1).max(120),
        body: z.string().min(1).max(1000),
        photoUrl: z.string().max(2000).nullish(),
      }),
    )
    .mutation(({ input }) => {
      const authorName = cleanText(input.authorName, 120);
      const body = cleanMultiline(input.body, 1000);
      if (!authorName || !body) badRequest("Name and testimonial text are required.");
      const photoUrl = input.photoUrl ? safeUrl(input.photoUrl) : null;
      if (input.photoUrl && !photoUrl) badRequest("Photo URL must be an http(s) link or a path starting with /.");
      return q.createTestimonial({ authorName, body, photoUrl });
    }),

  setPublished: adminProcedure
    .input(z.object({ id: z.string().uuid(), published: z.boolean() }))
    .mutation(async ({ input }) => {
      const row = await q.setTestimonialPublished(input.id, input.published);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such testimonial." });
      return row;
    }),

  remove: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const ok = await q.deleteTestimonial(input.id);
      if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "No such testimonial." });
      return { ok: true };
    }),
});

// ── Policy pages (public read, admin write) ───────────────────────────────────

const policySlugEnum = z.enum(POLICY_SLUGS);

const policiesRouter = router({
  list: publicProcedure.query(async () => {
    const rows = await q.listPolicyPages();
    return rows.map((r) => ({ slug: r.slug, title: r.title }));
  }),

  get: publicProcedure.input(z.object({ slug: policySlugEnum })).query(async ({ input }) => {
    const row = await q.getPolicyPage(input.slug);
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "No such page." });
    return row;
  }),

  update: adminProcedure
    .input(z.object({ slug: policySlugEnum, title: z.string().min(1).max(120), body: z.string().min(1).max(20000) }))
    .mutation(({ input }) => {
      const title = cleanText(input.title, 120);
      const body = cleanMultiline(input.body, 20000);
      if (!title || !body) badRequest("Title and text are required.");
      return q.savePolicyPage(input.slug, title, body);
    }),
});

// ── Social feed (public read, admin write) ────────────────────────────────────

const socialRouter = router({
  list: publicProcedure.query(() => q.listSocialPosts()),

  create: adminProcedure
    .input(
      z.object({
        platform: z.enum(["instagram", "facebook", "tiktok"]).optional(),
        imageUrl: z.string().min(1).max(2000),
        caption: z.string().max(1000).nullish(),
        permalink: z.string().max(2000).nullish(),
        sortOrder: z.number().int().min(0).max(9999).optional(),
      }),
    )
    .mutation(({ input }) => {
      const imageUrl = safeUrl(input.imageUrl);
      if (!imageUrl) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Image URL must be an http(s) link or a path starting with /." });
      }
      const permalink = input.permalink ? safeUrl(input.permalink) : null;
      if (input.permalink && !permalink) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Post link must be an http(s) URL." });
      }
      return q.createSocialPost({
        platform: input.platform ?? "instagram",
        imageUrl,
        caption: cleanText(input.caption, 1000),
        permalink,
        sortOrder: input.sortOrder ?? 0,
      });
    }),

  remove: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ input }) => {
      const ok = await q.deleteSocialPost(input.id);
      if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "No such post." });
      return { ok: true };
    }),
});

// ── Settings (public read, admin write) ───────────────────────────────────────

const settingsRouter = router({
  get: publicProcedure.query(() => q.getSettings()),

  update: adminProcedure
    .input(
      z.object({
        shopName: z.string().min(1).max(160).optional(),
        tagline: z.string().max(300).nullish(),
        city: z.string().max(120).nullish(),
        address: z.string().max(400).nullish(),
        phone: z.string().max(40).nullish(),
        whatsappShoes: z.string().max(40).nullish(),
        whatsappWatches: z.string().max(40).nullish(),
        whatsappAccessories: z.string().max(40).nullish(),
        email: z.string().max(200).nullish(),
        hours: z.array(z.object({ day: z.string(), hours: z.string() })).max(14).optional(),
        hoursConfirmed: z.boolean().optional(),
        instagram: z.string().max(2000).nullish(),
        instagramWatches: z.string().max(2000).nullish(),
        tiktok: z.string().max(2000).nullish(),
        facebook: z.string().max(2000).nullish(),
        mapLat: z.string().max(40).nullish(),
        mapLng: z.string().max(40).nullish(),
        airtelMoneyNumber: z.string().max(40).nullish(),
        mpambaNumber: z.string().max(40).nullish(),
        paymentAccountName: z.string().max(120).nullish(),
        paymentNotes: z.string().max(600).nullish(),
        deliveryNotes: z.string().max(600).nullish(),
      }),
    )
    .mutation(async ({ input }) => {
      // Social links land in href — validate each one rather than trusting it.
      const links: Record<string, string | null | undefined> = {};
      for (const key of ["instagram", "instagramWatches", "tiktok", "facebook"] as const) {
        const raw = input[key];
        if (raw === undefined) continue;
        const safe = raw ? safeUrl(raw) : null;
        if (raw && !safe) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `${key} must be an http(s) URL.` });
        }
        links[key] = safe;
      }

      const row = await q.updateSettings({
        ...(input.shopName !== undefined ? { shopName: cleanText(input.shopName, 160) ?? input.shopName } : {}),
        ...(input.tagline !== undefined ? { tagline: cleanText(input.tagline, 300) } : {}),
        ...(input.city !== undefined ? { city: cleanText(input.city, 120) } : {}),
        ...(input.address !== undefined ? { address: cleanMultiline(input.address, 400) } : {}),
        ...(input.phone !== undefined ? { phone: cleanText(input.phone, 40) } : {}),
        ...(input.whatsappShoes !== undefined ? { whatsappShoes: cleanText(input.whatsappShoes, 40) } : {}),
        ...(input.whatsappWatches !== undefined ? { whatsappWatches: cleanText(input.whatsappWatches, 40) } : {}),
        ...(input.whatsappAccessories !== undefined ? { whatsappAccessories: cleanText(input.whatsappAccessories, 40) } : {}),
        ...(input.email !== undefined ? { email: cleanText(input.email, 200) } : {}),
        ...(input.hours !== undefined ? { hours: JSON.stringify(cleanHours(input.hours)) } : {}),
        ...(input.hoursConfirmed !== undefined ? { hoursConfirmed: input.hoursConfirmed } : {}),
        ...links,
        ...(input.mapLat !== undefined ? { mapLat: cleanText(input.mapLat, 40) } : {}),
        ...(input.mapLng !== undefined ? { mapLng: cleanText(input.mapLng, 40) } : {}),
        ...(input.airtelMoneyNumber !== undefined ? { airtelMoneyNumber: cleanText(input.airtelMoneyNumber, 40) } : {}),
        ...(input.mpambaNumber !== undefined ? { mpambaNumber: cleanText(input.mpambaNumber, 40) } : {}),
        ...(input.paymentAccountName !== undefined ? { paymentAccountName: cleanText(input.paymentAccountName, 120) } : {}),
        ...(input.paymentNotes !== undefined ? { paymentNotes: cleanMultiline(input.paymentNotes, 600) } : {}),
        ...(input.deliveryNotes !== undefined ? { deliveryNotes: cleanMultiline(input.deliveryNotes, 600) } : {}),
      });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Settings row is missing." });
      return row;
    }),
});

const mediaRouter = router({
  upload: adminProcedure
    .input(z.object({ dataBase64: z.string().min(16).max(MAX_PHOTO_BASE64_CHARS) }))
    .mutation(async ({ input }) => {
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(input.dataBase64)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "That file could not be read as a photo." });
      }
      const bytes = Buffer.from(input.dataBase64, "base64");
      if (bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "That photo is too large. Choose a smaller one." });
      }
      const mime = detectPhotoMime(bytes);
      if (!mime) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only JPEG, PNG or WebP photos can be added." });
      }
      const row = await q.saveMedia({ mime, dataBase64: bytes.toString("base64"), sizeBytes: bytes.length });
      return { url: mediaUrl(row.id) };
    }),
});

export const appRouter = router({
  auth: authRouter,
  products: productsRouter,
  orders: ordersRouter,
  reports: reportsRouter,
  testimonials: testimonialsRouter,
  policies: policiesRouter,
  social: socialRouter,
  settings: settingsRouter,
  media: mediaRouter,
});

export type AppRouter = typeof appRouter;
