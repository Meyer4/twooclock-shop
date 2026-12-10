// ── In-memory rate limiter ──────────────────────────────────────────────────
// A fixed-window counter per key. Deliberately in-process: this app runs as a
// single resident Node process, so a Map is the whole store. If it is ever
// scaled to several instances, each instance would count separately and the
// effective limit would multiply — at that point this needs Redis, and the
// call sites below do not change.
//
// Two keys are tracked for login on purpose: per-IP stops one machine hammering
// the form, per-email stops a botnet spraying ONE account from many machines.
// Either alone leaves an obvious hole.

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Drop expired buckets so the Map cannot grow without bound. */
function sweep(now: number) {
  if (buckets.size < 5000) return;
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/**
 * Count one attempt against `key`. Returns `allowed: false` once the window's
 * budget is spent, with the seconds until it resets.
 */
export function hit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  existing.count += 1;
  if (existing.count > limit) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  return { allowed: true };
}

/** Clear a key's budget — called after a SUCCESSFUL login so a legitimate user
 *  who mistyped a few times is not left throttled. */
export function reset(key: string) {
  buckets.delete(key);
}

/** Test-only: wipe every bucket. */
export function clearAll() {
  buckets.clear();
}

/** Best-effort client IP. Behind the platform's proxy the real address is in
 *  X-Forwarded-For (first entry). Falls back to a constant so a missing header
 *  degrades to a single shared bucket rather than to no limit at all. */
export function clientIp(headers: { get(name: string): string | null | undefined }): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip") ?? "unknown";
}

export const LIMITS = {
  loginPerIp: { limit: 10, windowMs: 15 * 60 * 1000 },
  loginPerEmail: { limit: 5, windowMs: 15 * 60 * 1000 },
  signupPerIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  ownerPerIp: { limit: 10, windowMs: 15 * 60 * 1000 },
  ownerGlobal: { limit: 40, windowMs: 15 * 60 * 1000 },
  orderPerIp: { limit: 10, windowMs: 60 * 60 * 1000 },
  viewPerProduct: { limit: 1, windowMs: 10 * 60 * 1000 },
} as const;
