import { createHmac, timingSafeEqual } from "node:crypto";

export const JOB_SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

export type JobVerification =
  | { ok: true }
  | { ok: false; reason: "disabled" | "missing" | "stale" | "invalid" | "replayed" };

const seenSignatures = new Map<string, number>();

function sweep(nowSeconds: number): void {
  for (const [signature, expiresAt] of seenSignatures) {
    if (expiresAt <= nowSeconds) seenSignatures.delete(signature);
  }
}

export function signJobPayload(secret: string, timestamp: string, name: string, body: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${name}.${body}`).digest("hex");
}

/**
 * Verifies a scheduled-job callback.
 *
 * The caller signs `${timestamp}.${jobName}.${rawBody}` with HMAC-SHA256 and the
 * shared secret, and sends the hex digest in `x-platform-signature` together with
 * a unix-seconds `x-platform-timestamp`. A request is accepted once: the same
 * signature inside the tolerance window is rejected as a replay.
 */
export function verifyJobRequest(input: {
  secret: string;
  name: string;
  timestamp: string | undefined;
  signature: string | undefined;
  body: string;
  nowSeconds?: number;
}): JobVerification {
  if (!input.secret) return { ok: false, reason: "disabled" };
  if (!input.timestamp || !input.signature) return { ok: false, reason: "missing" };

  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const issuedAt = Number(input.timestamp);
  if (!Number.isInteger(issuedAt) || Math.abs(now - issuedAt) > JOB_SIGNATURE_TOLERANCE_SECONDS) {
    return { ok: false, reason: "stale" };
  }

  const supplied = input.signature.trim().toLowerCase().replace(/^sha256=/, "");
  const expected = signJobPayload(input.secret, input.timestamp, input.name, input.body);
  const suppliedBuf = Buffer.from(supplied, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (suppliedBuf.length !== expectedBuf.length || !timingSafeEqual(suppliedBuf, expectedBuf)) {
    return { ok: false, reason: "invalid" };
  }

  sweep(now);
  if (seenSignatures.has(expected)) return { ok: false, reason: "replayed" };
  seenSignatures.set(expected, issuedAt + JOB_SIGNATURE_TOLERANCE_SECONDS * 2);
  return { ok: true };
}

export function clearSeenJobSignatures(): void {
  seenSignatures.clear();
}
