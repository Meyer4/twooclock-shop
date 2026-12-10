import { beforeEach, describe, expect, it } from "vitest";
import {
  clearSeenJobSignatures,
  JOB_SIGNATURE_TOLERANCE_SECONDS,
  signJobPayload,
  verifyJobRequest,
} from "./job-signature";

const SECRET = "job-secret-for-tests-only-0123456789";
const NOW = 1_800_000_000;

function request(overrides: Partial<Parameters<typeof verifyJobRequest>[0]> = {}) {
  const timestamp = String(NOW);
  return {
    secret: SECRET,
    name: "nightly",
    timestamp,
    signature: signJobPayload(SECRET, timestamp, "nightly", ""),
    body: "",
    nowSeconds: NOW,
    ...overrides,
  };
}

beforeEach(() => clearSeenJobSignatures());

describe("verifyJobRequest", () => {
  it("accepts a correctly signed, fresh request", () => {
    expect(verifyJobRequest(request())).toEqual({ ok: true });
  });

  it("is disabled when no secret is configured", () => {
    expect(verifyJobRequest(request({ secret: "" }))).toEqual({ ok: false, reason: "disabled" });
  });

  it("rejects a request with no signature or timestamp", () => {
    expect(verifyJobRequest(request({ signature: undefined }))).toEqual({ ok: false, reason: "missing" });
    expect(verifyJobRequest(request({ timestamp: undefined }))).toEqual({ ok: false, reason: "missing" });
  });

  it("rejects a header that is present but not a real signature", () => {
    expect(verifyJobRequest(request({ signature: "anything" }))).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a signature made with another secret", () => {
    const forged = signJobPayload("another-secret", String(NOW), "nightly", "");
    expect(verifyJobRequest(request({ signature: forged }))).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a signature reused for a different job name or body", () => {
    expect(verifyJobRequest(request({ name: "other-job" }))).toEqual({ ok: false, reason: "invalid" });
    expect(verifyJobRequest(request({ body: "{\"x\":1}" }))).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects stale and future timestamps", () => {
    const old = String(NOW - JOB_SIGNATURE_TOLERANCE_SECONDS - 1);
    const future = String(NOW + JOB_SIGNATURE_TOLERANCE_SECONDS + 1);
    expect(
      verifyJobRequest(request({ timestamp: old, signature: signJobPayload(SECRET, old, "nightly", "") })),
    ).toEqual({ ok: false, reason: "stale" });
    expect(
      verifyJobRequest(request({ timestamp: future, signature: signJobPayload(SECRET, future, "nightly", "") })),
    ).toEqual({ ok: false, reason: "stale" });
    expect(verifyJobRequest(request({ timestamp: "not-a-number" }))).toEqual({ ok: false, reason: "stale" });
  });

  it("rejects an exact replay of an accepted request", () => {
    expect(verifyJobRequest(request())).toEqual({ ok: true });
    expect(verifyJobRequest(request())).toEqual({ ok: false, reason: "replayed" });
  });

  it("accepts the sha256= prefixed form", () => {
    const timestamp = String(NOW);
    const signature = `sha256=${signJobPayload(SECRET, timestamp, "nightly", "")}`;
    expect(verifyJobRequest(request({ signature }))).toEqual({ ok: true });
  });
});
