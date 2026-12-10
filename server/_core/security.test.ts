import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { isTrustedOrigin, originGuard, parseAllowedOrigins, securityHeaders } from "./security";

describe("securityHeaders", () => {
  const app = new Hono();
  app.use("*", securityHeaders({ isProd: true, frameAncestors: ["'self'"] }));
  app.get("/", (c) => c.text("ok"));

  it("sends the full set of protective headers", async () => {
    const res = await app.request("/");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(res.headers.get("strict-transport-security")).toContain("max-age=63072000");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("permissions-policy")).toContain("camera=()");
  });

  it("omits HSTS outside production and X-Frame-Options when embedding is allowed", async () => {
    const dev = new Hono();
    dev.use("*", securityHeaders({ isProd: false, frameAncestors: ["https://partner.example"] }));
    dev.get("/", (c) => c.text("ok"));
    const res = await dev.request("/");
    expect(res.headers.get("strict-transport-security")).toBeNull();
    expect(res.headers.get("x-frame-options")).toBeNull();
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors https://partner.example");
  });
});

describe("isTrustedOrigin", () => {
  const base = { secFetchSite: undefined, hosts: ["shop.example.mw"], allowedOrigins: [] as string[] };

  it("trusts the site's own origin", () => {
    expect(isTrustedOrigin({ ...base, origin: "https://shop.example.mw" })).toBe(true);
  });

  it("rejects another site's origin", () => {
    expect(isTrustedOrigin({ ...base, origin: "https://evil.example.com" })).toBe(false);
    expect(isTrustedOrigin({ ...base, origin: "https://shop.example.mw.evil.com" })).toBe(false);
  });

  it("rejects an unparseable origin such as the literal string null", () => {
    expect(isTrustedOrigin({ ...base, origin: "null" })).toBe(false);
  });

  it("trusts an explicitly allowed origin", () => {
    expect(
      isTrustedOrigin({ ...base, origin: "https://www.twoclock.mw", allowedOrigins: ["https://www.twoclock.mw"] }),
    ).toBe(true);
  });

  it("without an Origin header only refuses requests the browser marked cross-site", () => {
    expect(isTrustedOrigin({ ...base, origin: undefined, secFetchSite: "same-origin" })).toBe(true);
    expect(isTrustedOrigin({ ...base, origin: undefined, secFetchSite: undefined })).toBe(true);
    expect(isTrustedOrigin({ ...base, origin: undefined, secFetchSite: "cross-site" })).toBe(false);
  });
});

describe("parseAllowedOrigins", () => {
  it("normalises valid entries and drops junk", () => {
    expect(parseAllowedOrigins("https://a.example/ , nonsense, https://b.example:8443/path")).toEqual([
      "https://a.example",
      "https://b.example:8443",
    ]);
    expect(parseAllowedOrigins("")).toEqual([]);
  });
});

describe("originGuard", () => {
  function build(enforce: boolean) {
    const app = new Hono();
    app.use("/trpc/*", originGuard({ enforce, allowedOrigins: [] }));
    app.all("/trpc/x", (c) => c.text("reached"));
    return app;
  }

  it("blocks a cross-origin POST", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await build(true).request("http://shop.example.mw/trpc/x", {
      method: "POST",
      headers: { origin: "https://evil.example.com", host: "shop.example.mw" },
    });
    expect(res.status).toBe(403);
  });

  it("allows a same-origin POST", async () => {
    const res = await build(true).request("http://shop.example.mw/trpc/x", {
      method: "POST",
      headers: { origin: "http://shop.example.mw", host: "shop.example.mw" },
    });
    expect(res.status).toBe(200);
  });

  it("never blocks reads", async () => {
    const res = await build(true).request("http://shop.example.mw/trpc/x", {
      method: "GET",
      headers: { origin: "https://evil.example.com", host: "shop.example.mw" },
    });
    expect(res.status).toBe(200);
  });

  it("does nothing when not enforcing", async () => {
    const res = await build(false).request("http://shop.example.mw/trpc/x", {
      method: "POST",
      headers: { origin: "https://evil.example.com", host: "shop.example.mw" },
    });
    expect(res.status).toBe(200);
  });
});
