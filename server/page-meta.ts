import type { Context } from "hono";
import { env } from "./_core/env";
import * as q from "./db";
import { injectHead, metaForPath, renderHead, robotsTxt, sitemapXml, type SeoSettings } from "./seo";

const HOST_PATTERN = /^[a-z0-9.-]+(:\d{1,5})?$/i;

export function resolveBaseUrl(c: Context): string {
  const configured = env.config("SITE_URL", "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  const forwardedHost = c.req.header("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || c.req.header("host") || "";
  if (!HOST_PATTERN.test(host)) return new URL(c.req.url).origin;
  const proto = c.req.header("x-forwarded-proto")?.split(",")[0]?.trim() || new URL(c.req.url).protocol.replace(":", "");
  return `${proto === "https" ? "https" : "http"}://${host}`;
}

function toSeoSettings(row: q.SettingsRow | null): SeoSettings | null {
  return row;
}

/** Adds the right title, description, share tags and structured data to the page. */
export async function decorateHtml(c: Context, html: string): Promise<string> {
  try {
    const baseUrl = resolveBaseUrl(c);
    const path = new URL(c.req.url).pathname.replace(/\/+$/, "") || "/";
    const settings = toSeoSettings(await q.getSettings());
    const defaultImage = path === "/" ? ((await q.listFeaturedProducts())[0]?.imageUrl ?? null) : null;
    const meta = await metaForPath(
      baseUrl,
      path,
      settings,
      {
        product: (slug) => q.getProductBySlug(slug),
        policyTitle: async (slug) => (await q.getPolicyPage(slug))?.title ?? null,
      },
      defaultImage,
    );
    return injectHead(html, renderHead(baseUrl, meta));
  } catch (error) {
    console.error("[seo] could not decorate page; serving it plain", error);
    return html;
  }
}

export async function serveSitemap(c: Context): Promise<Response> {
  try {
    const rows = await q.listProducts();
    c.header("Cache-Control", "public, max-age=3600");
    return c.body(sitemapXml(resolveBaseUrl(c), rows.map((r) => r.slug)), 200, {
      "Content-Type": "application/xml; charset=utf-8",
    });
  } catch (error) {
    console.error("[seo] sitemap failed", error);
    return c.text("sitemap unavailable", 503);
  }
}

export function serveRobots(c: Context): Response {
  c.header("Cache-Control", "public, max-age=3600");
  return c.body(robotsTxt(resolveBaseUrl(c)), 200, { "Content-Type": "text/plain; charset=utf-8" });
}
