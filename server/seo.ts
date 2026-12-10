import { POLICY_SLUGS } from "../shared/policies";

export type SeoProduct = {
  slug: string;
  name: string;
  subtitle: string | null;
  description: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  currency: string;
  soldOut: boolean;
  collection: string;
};

export type SeoSettings = {
  shopName: string;
  tagline: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  mapLat: string | null;
  mapLng: string | null;
};

export type PageMeta = {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  type?: "website" | "product";
  noindex?: boolean;
  jsonLd?: unknown[];
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function absoluteUrl(baseUrl: string, pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  if (pathOrUrl.startsWith("/") && !pathOrUrl.startsWith("//")) return `${baseUrl}${pathOrUrl}`;
  return null;
}

function trimDescription(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

function jsonLdScript(data: unknown): string {
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
  return `<script type="application/ld+json">${json}</script>`;
}

export function renderHead(baseUrl: string, meta: PageMeta): string {
  const url = `${baseUrl}${meta.path}`;
  const image = absoluteUrl(baseUrl, meta.image);
  const description = trimDescription(meta.description);
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    meta.noindex ? `<meta name="robots" content="noindex, nofollow" />` : "",
    `<meta property="og:site_name" content="Two O'Clock Watch Store" />`,
    `<meta property="og:type" content="${meta.type === "product" ? "product" : "website"}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}" />` : "",
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}" />` : "",
    ...(meta.jsonLd ?? []).map(jsonLdScript),
  ];
  return tags.filter(Boolean).join("\n    ");
}

/** Replaces the static <title> and description in index.html and adds the rest. */
export function injectHead(html: string, headTags: string): string {
  const stripped = html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="description"[\s\S]*?\/>/i, "");
  return stripped.replace(/<\/head>/i, `    ${headTags}\n  </head>`);
}

export function localBusinessJsonLd(baseUrl: string, s: SeoSettings): unknown {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: s.shopName,
    url: baseUrl,
    ...(s.tagline ? { description: s.tagline } : {}),
    ...(s.phone ? { telephone: s.phone } : {}),
    ...(s.email ? { email: s.email } : {}),
    address: {
      "@type": "PostalAddress",
      ...(s.address ? { streetAddress: s.address } : {}),
      addressLocality: s.city ?? "Lilongwe",
      addressCountry: "MW",
    },
    ...(s.mapLat && s.mapLng
      ? { geo: { "@type": "GeoCoordinates", latitude: Number(s.mapLat), longitude: Number(s.mapLng) } }
      : {}),
    sameAs: [s.instagram, s.facebook, s.tiktok].filter((v): v is string => Boolean(v)),
  };
}

export function productJsonLd(baseUrl: string, p: SeoProduct): unknown {
  const image = absoluteUrl(baseUrl, p.imageUrl);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    ...(p.description || p.subtitle ? { description: p.description ?? p.subtitle } : {}),
    ...(image ? { image: [image] } : {}),
    url: `${baseUrl}/product/${p.slug}`,
    ...(p.priceCents !== null
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: p.currency,
            price: (p.priceCents / 100).toFixed(2),
            availability: p.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
            url: `${baseUrl}/product/${p.slug}`,
          },
        }
      : {}),
  };
}

const COLLECTION_PAGES: Record<string, { title: string; description: string }> = {
  "/watches": {
    title: "Watches in Lilongwe",
    description: "Automatic, quartz and dress watches at Two O'Clock Watch Store, Lilongwe. Order on WhatsApp.",
  },
  "/sneakers": {
    title: "Sneakers in Lilongwe",
    description: "Jordan, Nike, Crocs and Dr Martens at Two O'Clock Watch Store, Lilongwe. Order on WhatsApp.",
  },
  "/accessories": {
    title: "Accessories in Lilongwe",
    description: "Socks, gift sets and finishing touches at Two O'Clock Watch Store, Lilongwe.",
  },
  "/visit": {
    title: "Visit the shop in Lilongwe",
    description: "Find Two O'Clock Watch Store in Lilongwe: address, map, opening hours and WhatsApp numbers.",
  },
};

const PRIVATE_PATHS = ["/admin", "/login", "/registry", "/cart"];

export type RouteLookup = {
  product: (slug: string) => Promise<SeoProduct | null>;
  policyTitle: (slug: string) => Promise<string | null>;
};

export async function metaForPath(
  baseUrl: string,
  path: string,
  settings: SeoSettings | null,
  lookup: RouteLookup,
  defaultImage: string | null,
): Promise<PageMeta> {
  const shop = settings?.shopName ?? "Two O'Clock Watch Store";
  const businessLd = settings ? [localBusinessJsonLd(baseUrl, settings)] : [];
  const base: PageMeta = {
    title: `${shop} — Watches & Sneakers, Lilongwe`,
    description: `${settings?.tagline ?? "Watches, sneakers and accessories, picked with care."} Order on WhatsApp from ${shop}, Lilongwe.`,
    path,
    image: defaultImage,
    jsonLd: businessLd,
  };

  if (path === "/") return { ...base, path: "/" };
  if (PRIVATE_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    return { ...base, title: `${shop}`, noindex: true };
  }

  const collection = COLLECTION_PAGES[path];
  if (collection) return { ...base, title: `${collection.title} | ${shop}`, description: collection.description };

  const productMatch = path.match(/^\/product\/([a-z0-9-]{1,80})$/);
  if (productMatch) {
    const product = await lookup.product(productMatch[1]);
    if (product) {
      const price = product.priceCents !== null ? ` — MK ${Math.round(product.priceCents / 100).toLocaleString("en-US")}` : "";
      return {
        title: `${product.name}${price} | ${shop}`,
        description:
          product.description ?? product.subtitle ?? `${product.name} at ${shop}, Lilongwe. Order on WhatsApp.`,
        path,
        image: product.imageUrl ?? defaultImage,
        type: "product",
        jsonLd: [...businessLd, productJsonLd(baseUrl, product)],
      };
    }
  }

  const policyMatch = path.match(/^\/policy\/([a-z]+)$/);
  if (policyMatch && (POLICY_SLUGS as readonly string[]).includes(policyMatch[1])) {
    const title = await lookup.policyTitle(policyMatch[1]);
    if (title) {
      return { ...base, title: `${title} | ${shop}`, description: `${title} for ${shop}, Lilongwe.` };
    }
  }

  return base;
}

export function sitemapXml(baseUrl: string, productSlugs: string[]): string {
  const paths = [
    "/",
    "/watches",
    "/sneakers",
    "/accessories",
    "/visit",
    "/search",
    ...POLICY_SLUGS.map((s) => `/policy/${s}`),
    ...productSlugs.map((s) => `/product/${s}`),
  ];
  const urls = paths.map((p) => `  <url><loc>${escapeHtml(baseUrl + p)}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(baseUrl: string): string {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /login",
    "Disallow: /registry",
    "Disallow: /cart",
    "Disallow: /trpc/",
    "Disallow: /api/",
    "",
    `Sitemap: ${baseUrl}/sitemap.xml`,
    "",
  ].join("\n");
}
