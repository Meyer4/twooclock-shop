import { describe, expect, it } from "vitest";
import {
  absoluteUrl,
  escapeHtml,
  injectHead,
  metaForPath,
  renderHead,
  robotsTxt,
  sitemapXml,
  type RouteLookup,
  type SeoProduct,
  type SeoSettings,
} from "./seo";

const BASE = "https://shop.example.mw";
const settings: SeoSettings = {
  shopName: "Two O'Clock Watch Store",
  tagline: "Watches and sneakers",
  city: "Lilongwe",
  address: "Glalle Complex",
  phone: "+265 997 326474",
  email: null,
  instagram: "https://instagram.com/x",
  facebook: null,
  tiktok: null,
  mapLat: "-13.97",
  mapLng: "33.78",
};
const product: SeoProduct = {
  slug: "classic",
  name: 'Classic "Silver" <b>',
  subtitle: "Quartz",
  description: "A watch.",
  imageUrl: "/products/classic.jpg",
  priceCents: 9_980_000,
  currency: "MWK",
  soldOut: false,
  collection: "watch",
};
const lookup: RouteLookup = {
  product: async (slug) => (slug === "classic" ? product : null),
  policyTitle: async (slug) => (slug === "returns" ? "Returns & Refunds" : null),
};

describe("escapeHtml / absoluteUrl", () => {
  it("escapes markup and quotes", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
  it("makes absolute URLs only from safe inputs", () => {
    expect(absoluteUrl(BASE, "/a.jpg")).toBe(`${BASE}/a.jpg`);
    expect(absoluteUrl(BASE, "https://cdn.x/a.jpg")).toBe("https://cdn.x/a.jpg");
    expect(absoluteUrl(BASE, "//evil.com/a.jpg")).toBeNull();
    expect(absoluteUrl(BASE, "javascript:alert(1)")).toBeNull();
    expect(absoluteUrl(BASE, null)).toBeNull();
  });
});

describe("metaForPath", () => {
  it("builds product meta with price, image and Product structured data", async () => {
    const meta = await metaForPath(BASE, "/product/classic", settings, lookup, null);
    expect(meta.title).toContain("MK 99,800");
    expect(meta.type).toBe("product");
    expect(JSON.stringify(meta.jsonLd)).toContain('"@type":"Product"');
    expect(JSON.stringify(meta.jsonLd)).toContain("InStock");
  });

  it("falls back to site defaults for an unknown product", async () => {
    const meta = await metaForPath(BASE, "/product/nope", settings, lookup, null);
    expect(meta.title).toContain("Two O'Clock Watch Store");
    expect(meta.type).toBeUndefined();
  });

  it("marks private pages noindex", async () => {
    for (const path of ["/admin", "/login", "/registry", "/cart"]) {
      expect((await metaForPath(BASE, path, settings, lookup, null)).noindex).toBe(true);
    }
  });

  it("titles policy and collection pages", async () => {
    expect((await metaForPath(BASE, "/policy/returns", settings, lookup, null)).title).toContain("Returns & Refunds");
    expect((await metaForPath(BASE, "/watches", settings, lookup, null)).title).toContain("Watches in Lilongwe");
  });

  it("includes LocalBusiness data on the home page", async () => {
    const meta = await metaForPath(BASE, "/", settings, lookup, "/hero.jpg");
    expect(JSON.stringify(meta.jsonLd)).toContain('"@type":"Store"');
    expect(JSON.stringify(meta.jsonLd)).toContain("Lilongwe");
  });
});

describe("renderHead / injectHead", () => {
  it("escapes hostile product names in every tag and in JSON-LD", async () => {
    const hostile = { ...product, name: '</script><script>alert(1)</script>"><img onerror=x>' };
    const meta = await metaForPath(BASE, "/product/classic", settings, { ...lookup, product: async () => hostile }, null);
    const head = renderHead(BASE, meta);
    expect(head).not.toContain("<script>alert(1)");
    expect(head).not.toContain("<img onerror");
    expect(head.match(/<\/script>/g)?.length).toBe(meta.jsonLd?.length);
  });

  it("swaps the static title and description", () => {
    const html = `<head><title>Old</title><meta name="description" content="old" /></head>`;
    const out = injectHead(html, "<title>New</title>");
    expect(out).toContain("<title>New</title>");
    expect(out).not.toContain("Old");
    expect(out).not.toContain('content="old"');
  });
});

describe("sitemap and robots", () => {
  it("lists pages, products and policies", () => {
    const xml = sitemapXml(BASE, ["classic"]);
    expect(xml).toContain(`<loc>${BASE}/product/classic</loc>`);
    expect(xml).toContain(`<loc>${BASE}/policy/returns</loc>`);
    expect(xml).not.toContain("/admin");
  });
  it("blocks private areas and points at the sitemap", () => {
    const txt = robotsTxt(BASE);
    expect(txt).toContain("Disallow: /admin");
    expect(txt).toContain(`Sitemap: ${BASE}/sitemap.xml`);
  });
});
