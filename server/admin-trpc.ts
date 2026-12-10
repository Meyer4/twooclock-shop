// ── Admin procedure gate ──────────────────────────────────────────────────────
// `_core/trpc.ts` ships an `adminProcedure` that trusts `ctx.user.role`. That is
// the wrong gate for this app: `users.role` is a flag on the platform's auth
// table, and the whole point of the rebuild is that admin rights must come from
// `admin_registry` — a table only the registry sign-up site writes.
//
// So this module defines the app's real gate. It is built from the exported
// `middleware` + `publicProcedure` primitives, which means `_core` is untouched
// and the check is still a genuine server-side tRPC middleware: a caller cannot
// reach an admin procedure without a valid admin cookie AND a live registry row.
//
// `resolveAdmin` re-reads the row on every request, so this gate also enforces
// revocation immediately — a deleted or revoked admin is refused on their next
// call, not when their token happens to expire.

import { TRPCError } from "@trpc/server";
import { middleware, publicProcedure } from "./_core/trpc";
import { resolveAdmin, type AdminUser } from "./admin-auth";

/** Resolves the admin (or null) and puts it on ctx for downstream procedures. */
export const withAdmin = middleware(async ({ ctx, next }) => {
  const admin = await resolveAdmin(ctx.c);
  return next({ ctx: { ...ctx, admin } });
});

/** Open to anyone, but `ctx.admin` is populated when an admin is signed in.
 *  Used by `admin.me` so the portal can ask "am I still an admin?" cheaply. */
export const maybeAdminProcedure = publicProcedure.use(withAdmin);

/** Requires a live registry admin. Throws UNAUTHORIZED (not FORBIDDEN) so the
 *  client's error handling treats "not an admin" the same as "not signed in" —
 *  both mean "go to the sign-in page", and neither reveals whether an account
 *  exists. */
export const adminProcedure = publicProcedure.use(
  middleware(async ({ ctx, next }) => {
    const admin = await resolveAdmin(ctx.c);
    if (!admin) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "Admin sign-in required.",
      });
    }
    return next({ ctx: { ...ctx, admin: admin as AdminUser } });
  }),
);
