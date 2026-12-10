// ── Admin authentication ──────────────────────────────────────────────────────
// The shop's admin portal is gated by `admin_registry` and NOTHING else.
//
// Why a separate table rather than `users.role`:
//   The old build granted admin by setting `users.role = 'admin'`, which meant
//   any code path that could create a user could create an admin. That is
//   exactly how the live site was compromised — a public signup mutation handed
//   out `role: "admin"` to anyone. Here, admin rights live in a table that only
//   the registry sign-up site writes, so "who is an admin" is a fact about a
//   row in that table, not a flag someone can set on a user.
//
// Two independent gates, both server-side:
//   1. REGISTRY GATE — an account must exist in `admin_registry` with
//      status='active'. No row, no admin. This is checked on EVERY request
//      (see `resolveAdmin`), not just at login, so revoking takes effect
//      immediately rather than when a token expires.
//   2. SETUP GATE — creating a registry account requires the owner's
//      OWNER_EMAIL + OWNER_SETUP_PASSWORD. Without both, the sign-up site
//      cannot mint an admin, so the registry cannot be filled by a stranger.
//
// Sessions are a signed JWT in an httpOnly cookie, scoped to this app's slug.
// The token carries the registry row id; `resolveAdmin` re-reads the row on
// every request, so a deleted or revoked row invalidates the session at once.
//
// ── Why `env` is imported lazily ──
// `_core/env.ts` evaluates `required("DATABASE_URL")` at MODULE LOAD. A static
// import here would therefore make this module — and everything that imports
// it, including `routers.ts` — unimportable in any unit test that does not mock
// env. `_core/test-caller.test.ts` is exactly such a test and cannot be edited.
// So env is resolved on first use, inside the async functions that need it.

import type { Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { SignJWT, jwtVerify } from "jose";
import { compare, hash as bcryptHash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "./_core/db";
import { isUniqueViolation } from "./_core/db-errors";
import { adminRegistry } from "../drizzle/schema";
import { sessionCookieClearOptions, sessionCookieOptions, requestIsSecure } from "./_core/session-cookie";

/** The admin identity as the rest of the app sees it. Never carries a hash.
 *
 * `role` is a literal "admin" rather than a stored column: a row in
 * `admin_registry` IS an admin by definition, so there is no second flag that
 * could disagree with the registry. It is present so this shape stays
 * assignable to the platform's `SessionUser` (which `_core/useAuth.tsx` still
 * types against) without that file needing to change. */
export type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  role: "admin";
};

type AppEnv = typeof import("./_core/env").env;
let cachedEnv: AppEnv | undefined;

/** Resolve `_core/env` on first use, never at module load. */
async function getEnv(): Promise<AppEnv> {
  if (!cachedEnv) cachedEnv = (await import("./_core/env")).env;
  return cachedEnv;
}

/** Distinct cookie from the platform's `app_session_*` so the two can never be
 *  confused: an ordinary signed-in user has no admin cookie and vice versa. */
function adminCookieName(appSlug: string): string {
  return `admin_session_${appSlug}`;
}

/** Domain-separated from the platform JWT secret: a token minted for the shop
 *  session must not verify as an admin token even if both used the same key. */
function secretKey(jwtSecret: string): Uint8Array {
  return new TextEncoder().encode(`${jwtSecret}:admin-registry:v1`);
}

export class AdminAuthError extends Error {}
export class AdminEmailTakenError extends AdminAuthError {}

/** Constant-time-ish compare. Length first (leaks length, not content), then a
 *  full-length XOR loop so the time does not depend on where they differ. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Read the owner secrets where they are used, never at module load — an unset
 *  variable must not take down every page that does not need it. */
export async function ownerSecrets(): Promise<{ email: string; password: string }> {
  const env = await getEnv();
  return {
    email: env.secret("OWNER_EMAIL").trim().toLowerCase(),
    password: env.secret("OWNER_SETUP_PASSWORD"),
  };
}

/** True when the submitted pair matches the owner secrets exactly. */
export async function matchesOwner(email: string, password: string): Promise<boolean> {
  const owner = await ownerSecrets();
  const emailOk = safeEqual(email.trim().toLowerCase(), owner.email);
  const passwordOk = safeEqual(password, owner.password);
  return emailOk && passwordOk;
}

/** Resolve the signed-in admin from the request, or null.
 *
 *  Re-reads the registry row on every call. That is one indexed lookup per
 *  request and it is what makes revocation immediate: a row that is deleted or
 *  flipped to 'revoked' stops working on the very next request, instead of
 *  lingering until a token expires. */
export async function resolveAdmin(c: Context): Promise<AdminUser | null> {
  const env = await getEnv();
  const token = getCookie(c, adminCookieName(env.appSlug));
  if (!token) return null;
  let rowId: string | undefined;
  try {
    const { payload } = await jwtVerify(token, secretKey(env.jwtSecret));
    rowId = payload.sub;
  } catch {
    return null; // expired / tampered / wrong key → anonymous
  }
  if (!rowId) return null;

  const [row] = await db.select().from(adminRegistry).where(eq(adminRegistry.id, rowId)).limit(1);
  if (!row || row.status !== "active") return null;
  return { id: row.id, email: row.email, name: row.name, role: "admin" };
}

/** Verify an email + password against the registry. Throws AdminAuthError on
 *  any failure, with ONE message for both halves so a probe cannot learn which
 *  was wrong (and therefore cannot enumerate registered emails). */
export async function verifyAdminCredentials(email: string, password: string): Promise<AdminUser> {
  const normalised = email.trim().toLowerCase();
  const [row] = await db.select().from(adminRegistry).where(eq(adminRegistry.email, normalised)).limit(1);

  // Always run a bcrypt compare, even when the row is missing, so a registered
  // address does not answer measurably faster than an unregistered one.
  const hash = row?.passwordHash ?? "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv";
  const ok = await compare(password, hash);

  if (!row || !ok) throw new AdminAuthError("Incorrect email or password.");
  if (row.status !== "active") throw new AdminAuthError("This admin account has been revoked.");

  await db.update(adminRegistry).set({ lastLoginAt: new Date() }).where(eq(adminRegistry.id, row.id));
  return { id: row.id, email: row.email, name: row.name, role: "admin" };
}

/** Create a registry account. Caller MUST have verified the owner secrets
 *  first — this function does not check them, so it is never reachable from a
 *  public procedure without that gate. */
export async function createAdminAccount(
  email: string,
  password: string,
  name?: string,
): Promise<AdminUser> {
  const normalised = email.trim().toLowerCase();
  const passwordHash = await bcryptHash(password, 10);
  try {
    const [row] = await db
      .insert(adminRegistry)
      .values({ email: normalised, passwordHash, name: name?.trim() || null })
      .returning();
    return { id: row.id, email: row.email, name: row.name, role: "admin" };
  } catch (e) {
    if (isUniqueViolation(e)) {
      throw new AdminEmailTakenError("That email is already registered as an admin.");
    }
    throw e;
  }
}

/** Issue the admin session cookie. */
export async function startAdminSession(c: Context, adminId: string): Promise<void> {
  const env = await getEnv();
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime("12h") // shorter than a shop session: this is the admin portal
    .sign(secretKey(env.jwtSecret));
  setCookie(
    c,
    adminCookieName(env.appSlug),
    token,
    sessionCookieOptions(env.isProd || requestIsSecure(c)),
  );
}

export async function endAdminSession(c: Context): Promise<void> {
  const env = await getEnv();
  for (const opt of sessionCookieClearOptions()) {
    deleteCookie(c, adminCookieName(env.appSlug), opt);
  }
}

/** How many registry accounts exist — the sign-up site shows this so the owner
 *  can see at a glance who has been created. */
export async function listAdminAccounts(): Promise<
  Array<AdminUser & { status: string; createdAt: Date; lastLoginAt: Date | null }>
> {
  const rows = await db.select().from(adminRegistry).orderBy(adminRegistry.createdAt);
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    name: r.name,
    role: "admin" as const,
    status: r.status,
    createdAt: r.createdAt,
    lastLoginAt: r.lastLoginAt,
  }));
}

/** Revoke (or restore) a registry account. Revocation is immediate because
 *  `resolveAdmin` re-reads the row on every request. */
export async function setAdminStatus(id: string, status: "active" | "revoked"): Promise<boolean> {
  const rows = await db
    .update(adminRegistry)
    .set({ status })
    .where(eq(adminRegistry.id, id))
    .returning({ id: adminRegistry.id });
  return rows.length > 0;
}
