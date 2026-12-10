import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { makeCaller } from "./_core/test-caller";

// ── Mocks ─────────────────────────────────────────────────────────────────────
// routers.ts touches _core/db, _core/env, ./admin-auth and the business ./db.
// All four are mocked so the router can be exercised without a real database,
// a real bcrypt hash or a real session cookie. ./_core/trpc stays REAL, so the
// adminProcedure gate under test is the actual one the app ships.
//
// ./admin-auth is mocked at its own boundary (not drizzle's internals): the
// tests assert the ROUTER's behaviour — which gate it applies, what it refuses,
// what it writes — and the registry's own SQL is exercised by the live
// end-to-end checks against the running server.

const OWNER_EMAIL = "owner@twoclock.mw";
const OWNER_PASSWORD = "correct-horse-battery";

// The registry, as the mocked admin-auth sees it.
let registry: Array<{ id: string; email: string; name: string | null; status: string }> = [];

vi.mock("./admin-auth", () => {
  class AdminAuthError extends Error {}
  class AdminEmailTakenError extends AdminAuthError {}

  const toAdmin = (r: { id: string; email: string; name: string | null }) => ({
    id: r.id,
    email: r.email,
    name: r.name,
    role: "admin" as const,
  });

  return {
    AdminAuthError,
    AdminEmailTakenError,
    safeEqual: (a: string, b: string) => a === b,
    ownerSecrets: () => ({ email: OWNER_EMAIL, password: OWNER_PASSWORD }),
    matchesOwner: (email: string, password: string) =>
      email.trim().toLowerCase() === OWNER_EMAIL && password === OWNER_PASSWORD,
    resolveAdmin: vi.fn(async () => null),
    verifyAdminCredentials: vi.fn(async (email: string, password: string) => {
      const row = registry.find((r) => r.email === email.trim().toLowerCase());
      if (!row || password !== "admin-password") throw new AdminAuthError("Incorrect email or password.");
      if (row.status !== "active") throw new AdminAuthError("This admin account has been revoked.");
      return toAdmin(row);
    }),
    createAdminAccount: vi.fn(async (email: string, _password: string, name?: string) => {
      const normalised = email.trim().toLowerCase();
      if (registry.some((r) => r.email === normalised)) {
        throw new AdminEmailTakenError("That email is already registered as an admin.");
      }
      const row = { id: `admin-${registry.length + 1}`, email: normalised, name: name ?? null, status: "active" };
      registry.push(row);
      return toAdmin(row);
    }),
    startAdminSession: vi.fn(async () => {}),
    endAdminSession: vi.fn(async () => {}),
    listAdminAccounts: vi.fn(async () => registry),
    setAdminStatus: vi.fn(async (id: string, status: string) => {
      const row = registry.find((r) => r.id === id);
      if (!row) return false;
      row.status = status;
      return true;
    }),
  };
});

vi.mock("./_core/env", () => ({
  env: {
    secret: (name: string) => {
      if (name === "OWNER_EMAIL") return OWNER_EMAIL;
      if (name === "OWNER_SETUP_PASSWORD") return OWNER_PASSWORD;
      throw new Error(`unexpected secret ${name}`);
    },
    config: (_n: string, fallback?: string) => fallback,
  },
}));

vi.mock("./_core/db", () => ({ db: {} }));

vi.mock("./db", () => ({
  listProducts: vi.fn(async () => []),
  listFeaturedProducts: vi.fn(async () => []),
  getProductBySlug: vi.fn(async () => null),
  createProduct: vi.fn(async (input: Record<string, unknown>) => ({ id: "p-1", ...input })),
  updateProduct: vi.fn(async () => null),
  deleteProduct: vi.fn(async () => true),
  listSocialPosts: vi.fn(async () => []),
  createSocialPost: vi.fn(async (input: Record<string, unknown>) => ({ id: "s-1", ...input })),
  deleteSocialPost: vi.fn(async () => true),
  getSettings: vi.fn(async () => null),
  updateSettings: vi.fn(async () => null),
  incrementProductViews: vi.fn(async () => {}),
  setProductStock: vi.fn(async () => ({ id: "p-1" })),
  getCatalogueBySlugs: vi.fn(async (): Promise<unknown[]> => []),
  createOrder: vi.fn(async () => ({ id: "o-1", ref: "TO-ABC234" })),
  listOrders: vi.fn(async () => []),
  listOrdersSince: vi.fn(async () => []),
  getOrder: vi.fn(async (): Promise<unknown> => null),
  setOrderStatus: vi.fn(async (): Promise<unknown> => null),
  deleteOrder: vi.fn(async () => true),
  listPublishedTestimonials: vi.fn(async () => []),
  listAllTestimonials: vi.fn(async () => []),
  createTestimonial: vi.fn(async (input: Record<string, unknown>) => ({ id: "t-1", ...input })),
  setTestimonialPublished: vi.fn(async () => null),
  deleteTestimonial: vi.fn(async () => true),
  listPolicyPages: vi.fn(async () => []),
  getPolicyPage: vi.fn(async () => null),
  savePolicyPage: vi.fn(async (slug: string, title: string, body: string) => ({ slug, title, body })),
}));

const adminAuth = await import("./admin-auth");
const { clearAll } = await import("./rate-limit");
const { appRouter } = await import("./routers");

// A Hono-ish context: clientIp() reads ctx.c.req.raw.headers.get("x-forwarded-for").
function ctxFor(ip = "203.0.113.7") {
  return {
    c: {
      req: { raw: { headers: { get: (k: string) => (k === "x-forwarded-for" ? ip : undefined) } } },
    } as never,
    db: {} as never,
    user: null,
  };
}

const anonymous = () => makeCaller(ctxFor());

/** A caller whose admin cookie resolves to a live registry row. */
const asAdmin = (email = "owner@twoclock.mw") => {
  vi.mocked(adminAuth.resolveAdmin).mockResolvedValue({
    id: "admin-1",
    email,
    name: "Owner",
    role: "admin",
  });
  return makeCaller(ctxFor());
};

/** A caller with no admin cookie at all. */
const asNobody = () => {
  vi.mocked(adminAuth.resolveAdmin).mockResolvedValue(null);
  return makeCaller(ctxFor());
};

beforeEach(() => {
  registry = [];
  clearAll();
  vi.clearAllMocks();
  vi.mocked(adminAuth.resolveAdmin).mockResolvedValue(null);
});

// ── The security hole this app was rebuilt to close ───────────────────────────
// The live site used to hand `role: "admin"` to anyone who POSTed a made-up
// email and password to auth.signup. These tests pin the replacement.

describe("auth.signup — public sign-up is closed", () => {
  it("refuses a random email and a random password", async () => {
    const err = await anonymous()
      .auth.signup({ email: "audit-probe@example.com", password: "TotallyRandom123!" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
    expect(adminAuth.createAdminAccount).not.toHaveBeenCalled();
  });

  it("refuses even the owner's own credentials — this path is dead", async () => {
    const err = await anonymous()
      .auth.signup({ email: OWNER_EMAIL, password: OWNER_PASSWORD })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("FORBIDDEN");
    expect(adminAuth.createAdminAccount).not.toHaveBeenCalled();
  });
});

describe("auth.createAdmin — the only way into the registry", () => {
  it("refuses a random email and password with no owner secrets", async () => {
    const err = await anonymous()
      .auth.createAdmin({
        ownerEmail: "attacker@example.com",
        ownerPassword: "guess",
        email: "attacker@example.com",
        password: "TotallyRandom123!",
      })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
    expect(adminAuth.createAdminAccount).not.toHaveBeenCalled();
  });

  it("refuses the right owner email with the wrong owner password", async () => {
    const err = await anonymous()
      .auth.createAdmin({
        ownerEmail: OWNER_EMAIL,
        ownerPassword: "not-the-password",
        email: "new-admin@example.com",
        password: "admin-password",
      })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
    expect(adminAuth.createAdminAccount).not.toHaveBeenCalled();
  });

  it("refuses the right owner password with the wrong owner email", async () => {
    const err = await anonymous()
      .auth.createAdmin({
        ownerEmail: "attacker@example.com",
        ownerPassword: OWNER_PASSWORD,
        email: "new-admin@example.com",
        password: "admin-password",
      })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
    expect(adminAuth.createAdminAccount).not.toHaveBeenCalled();
  });

  it("creates the registry account when both owner secrets match", async () => {
    const admin = await anonymous().auth.createAdmin({
      ownerEmail: OWNER_EMAIL,
      ownerPassword: OWNER_PASSWORD,
      email: "new-admin@example.com",
      password: "admin-password",
      name: "New Admin",
    });

    expect(adminAuth.createAdminAccount).toHaveBeenCalledWith(
      "new-admin@example.com",
      "admin-password",
      "New Admin",
    );
    expect(admin.role).toBe("admin");
    expect(registry).toHaveLength(1);
    // The new admin is signed straight in.
    expect(adminAuth.startAdminSession).toHaveBeenCalled();
  });

  it("refuses a duplicate registry email", async () => {
    registry.push({ id: "admin-1", email: "taken@example.com", name: null, status: "active" });

    const err = await anonymous()
      .auth.createAdmin({
        ownerEmail: OWNER_EMAIL,
        ownerPassword: OWNER_PASSWORD,
        email: "taken@example.com",
        password: "admin-password",
      })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("CONFLICT");
  });
});

describe("auth.login — registry accounts only", () => {
  it("rejects a random email and password", async () => {
    const err = await anonymous()
      .auth.login({ email: "nobody@example.com", password: "whatever123" })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("rejects a registered email with the wrong password", async () => {
    registry.push({ id: "admin-1", email: "real@example.com", name: null, status: "active" });

    const err = await anonymous()
      .auth.login({ email: "real@example.com", password: "wrong" })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("accepts a registry account with the right password", async () => {
    registry.push({ id: "admin-1", email: "real@example.com", name: null, status: "active" });

    const admin = await anonymous().auth.login({ email: "real@example.com", password: "admin-password" });
    expect(admin.role).toBe("admin");
    expect(adminAuth.startAdminSession).toHaveBeenCalled();
  });

  it("rejects a revoked registry account", async () => {
    registry.push({ id: "admin-1", email: "gone@example.com", name: null, status: "revoked" });

    const err = await anonymous()
      .auth.login({ email: "gone@example.com", password: "admin-password" })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });
});

// ── Admin-only writes, enforced server-side ───────────────────────────────────
// The gate is adminProcedure, not a hidden button: a caller with no live
// registry row is refused by the server, whatever the client renders.

describe("admin-only writes", () => {
  const validProduct = {
    slug: "test-watch",
    collection: "watch" as const,
    name: "Test Watch",
    priceCents: 100000,
  };

  it("refuses products.create for an anonymous caller", async () => {
    const err = await asNobody().products.create(validProduct).catch((e) => e);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("allows products.create for a registry admin", async () => {
    const row = await asAdmin().products.create(validProduct);
    expect(row).toMatchObject({ slug: "test-watch", name: "Test Watch" });
  });

  it("refuses settings.update for a non-admin", async () => {
    const err = await asNobody().settings.update({ shopName: "Hacked" }).catch((e) => e);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("refuses social.create for a non-admin", async () => {
    const err = await asNobody().social.create({ imageUrl: "/products/x.jpg" }).catch((e) => e);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("refuses products.setPrice for a non-admin", async () => {
    const err = await asNobody()
      .products.setPrice({ id: "00000000-0000-4000-8000-000000000000", priceCents: 1 })
      .catch((e) => e);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("lets anyone read the catalogue", async () => {
    await expect(anonymous().products.list()).resolves.toEqual([]);
  });
});

// ── Price editing ─────────────────────────────────────────────────────────────
// The owner's main job in the portal. `setPrice` touches ONLY the price column,
// and `null` is a real state ("ask us"), not an error.

describe("products.setPrice", () => {
  const id = "00000000-0000-4000-8000-000000000000";

  it("sets a price for an admin", async () => {
    const q = await import("./db");
    vi.mocked(q.updateProduct).mockResolvedValueOnce({ id, priceCents: 19980000 } as never);

    const row = await asAdmin().products.setPrice({ id, priceCents: 19980000 });
    expect(row).toMatchObject({ priceCents: 19980000 });
    expect(q.updateProduct).toHaveBeenCalledWith(id, { priceCents: 19980000 });
  });

  it("clears a price back to 'ask us' with null", async () => {
    const q = await import("./db");
    vi.mocked(q.updateProduct).mockResolvedValueOnce({ id, priceCents: null } as never);

    const row = await asAdmin().products.setPrice({ id, priceCents: null });
    expect(row).toMatchObject({ priceCents: null });
    expect(q.updateProduct).toHaveBeenCalledWith(id, { priceCents: null });
  });

  it("404s for a product that does not exist", async () => {
    const q = await import("./db");
    vi.mocked(q.updateProduct).mockResolvedValueOnce(null as never);

    const err = await asAdmin()
      .products.setPrice({ id, priceCents: 100 })
      .catch((e) => e);
    expect((err as TRPCError).code).toBe("NOT_FOUND");
  });
});

// ── Input sanitising ──────────────────────────────────────────────────────────
// A `javascript:` URL in an image field or a feed permalink is script execution
// on every page that renders it, so the router refuses it outright.

describe("input sanitising", () => {
  it("refuses a javascript: image URL", async () => {
    const err = await asAdmin()
      .products.create({
        slug: "xss",
        collection: "watch",
        name: "XSS",
        priceCents: 100,
        imageUrl: "javascript:alert(1)",
      })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });

  it("refuses a javascript: feed permalink", async () => {
    const err = await asAdmin()
      .social.create({ imageUrl: "/products/x.jpg", permalink: "javascript:alert(1)" })
      .catch((e) => e);

    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });

  it("strips markup from a product name", async () => {
    const row = (await asAdmin().products.create({
      slug: "clean",
      collection: "watch",
      name: "<script>alert(1)</script>Clean",
      priceCents: 100,
    })) as { name: string };

    expect(row.name).not.toContain("<");
    expect(row.name).not.toContain(">");
  });
});

// ── Owner-gated registry operations ───────────────────────────────────────────
// The owner password must only ever travel in a POST body, and must not be
// guessable by hammering these endpoints.

describe("owner-gated registry operations", () => {
  it("sends the owner password as a POST (mutation), never as a query", () => {
    const procedures = appRouter._def.procedures as unknown as Record<string, { _def: { type: string } }>;
    expect(procedures["auth.list"]._def.type).toBe("mutation");
    expect(procedures["auth.setStatus"]._def.type).toBe("mutation");
  });

  it("lists the registry for the right owner credentials", async () => {
    registry.push({ id: "admin-1", email: "real@example.com", name: null, status: "active" });
    const rows = await anonymous().auth.list({ ownerEmail: OWNER_EMAIL, ownerPassword: OWNER_PASSWORD });
    expect(rows).toHaveLength(1);
  });

  it("refuses the registry list for wrong owner credentials", async () => {
    const err = await anonymous()
      .auth.list({ ownerEmail: OWNER_EMAIL, ownerPassword: "guess" })
      .catch((e) => e);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
    expect(adminAuth.listAdminAccounts).not.toHaveBeenCalled();
  });

  it("throttles repeated wrong owner guesses on the list endpoint", async () => {
    const caller = anonymous();
    for (let i = 0; i < 10; i += 1) {
      const err = await caller.auth.list({ ownerEmail: OWNER_EMAIL, ownerPassword: `guess-${i}` }).catch((e) => e);
      expect((err as TRPCError).code).toBe("UNAUTHORIZED");
    }
    const blocked = await caller
      .auth.list({ ownerEmail: OWNER_EMAIL, ownerPassword: OWNER_PASSWORD })
      .catch((e) => e);
    expect((blocked as TRPCError).code).toBe("TOO_MANY_REQUESTS");
  });

  it("throttles repeated wrong owner guesses on revoke", async () => {
    const caller = anonymous();
    const id = "00000000-0000-4000-8000-000000000001";
    for (let i = 0; i < 10; i += 1) {
      await caller
        .auth.setStatus({ ownerEmail: OWNER_EMAIL, ownerPassword: `guess-${i}`, id, status: "revoked" })
        .catch(() => undefined);
    }
    const blocked = await caller
      .auth.setStatus({ ownerEmail: OWNER_EMAIL, ownerPassword: OWNER_PASSWORD, id, status: "revoked" })
      .catch((e) => e);
    expect((blocked as TRPCError).code).toBe("TOO_MANY_REQUESTS");
    expect(adminAuth.setAdminStatus).not.toHaveBeenCalled();
  });

  it("revokes an account for the right owner credentials", async () => {
    registry.push({ id: "00000000-0000-4000-8000-000000000001", email: "a@example.com", name: null, status: "active" });
    await anonymous().auth.setStatus({
      ownerEmail: OWNER_EMAIL,
      ownerPassword: OWNER_PASSWORD,
      id: "00000000-0000-4000-8000-000000000001",
      status: "revoked",
    });
    expect(registry[0].status).toBe("revoked");
  });

  it("rejects admin passwords shorter than 10 characters", async () => {
    const err = await anonymous()
      .auth.createAdmin({
        ownerEmail: OWNER_EMAIL,
        ownerPassword: OWNER_PASSWORD,
        email: "short@example.com",
        password: "short-pw1",
      })
      .catch((e) => e);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
    expect(adminAuth.createAdminAccount).not.toHaveBeenCalled();
  });
});


// ── Catalogue: partial updates, stock, photos ─────────────────────────────────

describe("products.update — partial patches", () => {
  const ID = "00000000-0000-4000-8000-000000000010";

  it("accepts a patch without a slug and only writes the fields it named", async () => {
    const q = await import("./db");
    vi.mocked(q.updateProduct).mockResolvedValueOnce({ id: ID } as never);
    await asAdmin().products.update({ id: ID, patch: { sizes: ["41", "42"] } });
    expect(q.updateProduct).toHaveBeenCalledWith(ID, { sizes: JSON.stringify(["41", "42"]) });
  });

  it("does not reset gender, currency or collection when they are not in the patch", async () => {
    const q = await import("./db");
    vi.mocked(q.updateProduct).mockResolvedValueOnce({ id: ID } as never);
    await asAdmin().products.update({ id: ID, patch: { name: "New name" } });
    const written = vi.mocked(q.updateProduct).mock.calls.at(-1)?.[1] as Record<string, unknown>;
    expect(Object.keys(written)).toEqual(["name"]);
  });

  it("refuses an unsafe extra photo link", async () => {
    const err = await asAdmin()
      .products.update({ id: ID, patch: { images: ["/ok.jpg", "javascript:alert(1)"] } })
      .catch((e) => e);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });

  it("stores clean extra photos as JSON", async () => {
    const q = await import("./db");
    vi.mocked(q.updateProduct).mockResolvedValueOnce({ id: ID } as never);
    await asAdmin().products.update({ id: ID, patch: { images: ["/a.jpg", "  ", "https://cdn.example/b.jpg"] } });
    const written = vi.mocked(q.updateProduct).mock.calls.at(-1)?.[1] as { images: string };
    expect(JSON.parse(written.images)).toEqual(["/a.jpg", "https://cdn.example/b.jpg"]);
  });

  it("marks a new product sold out when it is created with zero stock", async () => {
    const q = await import("./db");
    await asAdmin().products.create({ slug: "zero", collection: "watch", name: "Zero", stock: 0 });
    const written = vi.mocked(q.createProduct).mock.calls.at(-1)?.[0] as { soldOut?: boolean };
    expect(written.soldOut).toBe(true);
  });
});

describe("stock and moderation writes are admin-only", () => {
  const ID = "00000000-0000-4000-8000-000000000011";

  it("refuses setStock, setSoldOut and trackView-independent writes for anonymous callers", async () => {
    const nobody = asNobody();
    expect(((await nobody.products.setStock({ id: ID, stock: 1, sizeStock: {} }).catch((e) => e)) as TRPCError).code).toBe("UNAUTHORIZED");
    expect(((await nobody.products.setSoldOut({ id: ID, soldOut: true }).catch((e) => e)) as TRPCError).code).toBe("UNAUTHORIZED");
    expect(((await nobody.orders.list().catch((e) => e)) as TRPCError).code).toBe("UNAUTHORIZED");
    expect(((await nobody.orders.setStatus({ id: ID, status: "paid" }).catch((e) => e)) as TRPCError).code).toBe("UNAUTHORIZED");
    expect(((await nobody.reports.summary({ days: 7 }).catch((e) => e)) as TRPCError).code).toBe("UNAUTHORIZED");
    expect(((await nobody.testimonials.create({ authorName: "A", body: "B" }).catch((e) => e)) as TRPCError).code).toBe("UNAUTHORIZED");
    expect(((await nobody.policies.update({ slug: "returns", title: "T", body: "B" }).catch((e) => e)) as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("lets an admin save a policy page with markup stripped", async () => {
    const row = (await asAdmin().policies.update({ slug: "returns", title: "Returns", body: "## Hi <script>x</script>" })) as { body: string };
    expect(row.body).not.toContain("<");
  });

  it("keeps unpublished testimonials off the public list", async () => {
    await expect(anonymous().testimonials.list()).resolves.toEqual([]);
    const err = await anonymous().testimonials.listAll().catch((e) => e);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });
});

// ── Orders ────────────────────────────────────────────────────────────────────

describe("orders.create", () => {
  const catalogueRow = {
    id: "p-1",
    slug: "classic",
    collection: "watch",
    name: "Classic",
    priceCents: 10_000_00,
    currency: "MWK",
    colors: "[]",
    sizes: "[]",
    stock: null,
    sizeStock: "{}",
    soldOut: false,
  };
  const valid = { fulfilment: "pickup" as const, items: [{ slug: "classic", qty: 2 }] };

  it("prices the order from the catalogue and returns the reference", async () => {
    const q = await import("./db");
    vi.mocked(q.getCatalogueBySlugs).mockResolvedValueOnce([catalogueRow] as never);
    const result = await anonymous().orders.create({ ...valid, customerName: "Mary" });
    expect(result.ref).toBe("TO-ABC234");
    expect(result.totalCents).toBe(20_000_00);
    const saved = vi.mocked(q.createOrder).mock.calls.at(-1)?.[0] as { lines: Array<{ unitPriceCents: number }>; totalCents: number };
    expect(saved.totalCents).toBe(20_000_00);
    expect(saved.lines[0].unitPriceCents).toBe(10_000_00);
  });

  it("rejects an unknown product without saving anything", async () => {
    const q = await import("./db");
    vi.mocked(q.getCatalogueBySlugs).mockResolvedValueOnce([]);
    const err = await anonymous().orders.create(valid).catch((e) => e);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
    expect(q.createOrder).not.toHaveBeenCalled();
  });

  it("rejects a sold-out product", async () => {
    const q = await import("./db");
    vi.mocked(q.getCatalogueBySlugs).mockResolvedValueOnce([{ ...catalogueRow, soldOut: true }] as never);
    const err = await anonymous().orders.create(valid).catch((e) => e);
    expect((err as TRPCError).message).toMatch(/sold out/);
  });

  it("requires an address for delivery", async () => {
    const err = await anonymous().orders.create({ ...valid, fulfilment: "delivery" }).catch((e) => e);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });

  it("refuses an empty cart and absurd quantities at the door", async () => {
    expect(((await anonymous().orders.create({ fulfilment: "pickup", items: [] }).catch((e) => e)) as TRPCError).code).toBe("BAD_REQUEST");
    expect(
      ((await anonymous().orders.create({ fulfilment: "pickup", items: [{ slug: "classic", qty: 999 }] }).catch((e) => e)) as TRPCError).code,
    ).toBe("BAD_REQUEST");
  });

  it("rate-limits order spam from one connection", async () => {
    const q = await import("./db");
    vi.mocked(q.getCatalogueBySlugs).mockResolvedValue([catalogueRow] as never);
    const caller = anonymous();
    for (let i = 0; i < 10; i += 1) await caller.orders.create(valid);
    const err = await caller.orders.create(valid).catch((e) => e);
    expect((err as TRPCError).code).toBe("TOO_MANY_REQUESTS");
    vi.mocked(q.getCatalogueBySlugs).mockReset();
    vi.mocked(q.getCatalogueBySlugs).mockResolvedValue([]);
  });

  it("strips markup from the customer's text", async () => {
    const q = await import("./db");
    vi.mocked(q.getCatalogueBySlugs).mockResolvedValueOnce([catalogueRow] as never);
    await anonymous().orders.create({ ...valid, customerName: "<b>Mary</b>", note: "<script>x</script>hi" });
    const saved = vi.mocked(q.createOrder).mock.calls.at(-1)?.[0] as { customerName: string; note: string };
    expect(saved.customerName).not.toContain("<");
    expect(saved.note).not.toContain("<");
  });
});

describe("orders.remove", () => {
  const ID = "00000000-0000-4000-8000-000000000012";

  it("will not delete an order that still holds stock", async () => {
    const q = await import("./db");
    vi.mocked(q.getOrder).mockResolvedValueOnce({ id: ID, stockApplied: true } as never);
    const err = await asAdmin().orders.remove({ id: ID }).catch((e) => e);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
    expect(q.deleteOrder).not.toHaveBeenCalled();
  });
});

describe("products.trackView", () => {
  it("counts a visit once per visitor and product in the window", async () => {
    const q = await import("./db");
    const caller = anonymous();
    await caller.products.trackView({ slug: "classic" });
    await caller.products.trackView({ slug: "classic" });
    await caller.products.trackView({ slug: "other" });
    expect(q.incrementProductViews).toHaveBeenCalledTimes(2);
  });
});
