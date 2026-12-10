// ── Input sanitising ────────────────────────────────────────────────────────
// Applied at the tRPC boundary, not in the form: the form is not the only
// caller, and a value stored once renders on every page that reads it.
//
// Two different jobs, deliberately kept apart:
//   • cleanText  — strip control characters and angle brackets from free text.
//   • safeUrl    — allow only http(s) or a site-relative path.
//
// safeUrl is the one that actually matters for XSS. Product image URLs and feed
// permalinks land in `src` and `href`, and `javascript:` / `data:` / `vbscript:`
// in either is script execution. Stripping `<` from a caption is defence in
// depth; refusing a `javascript:` href is the real fix.

/** Remove control characters and angle brackets, collapse runs of whitespace,
 *  and trim. Returns null for an empty result so a cleared field stores NULL
 *  rather than "". */
export function cleanText(value: string | null | undefined, maxLength = 2000): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim()
    .slice(0, maxLength);
  return cleaned === "" ? null : cleaned;
}

/** Same as cleanText but keeps internal newlines (descriptions, addresses). */
export function cleanMultiline(value: string | null | undefined, maxLength = 5000): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
  return cleaned === "" ? null : cleaned;
}

/**
 * Allow only an absolute http(s) URL or a site-relative path.
 *
 * Rejected: `javascript:`, `data:`, `vbscript:`, `file:`, protocol-relative
 * `//evil.com` (which inherits the page's scheme and leaves the site), and
 * anything that does not parse. Returns null when the value is not acceptable,
 * so the caller can decide whether to reject the request or keep the old value.
 */
export function safeUrl(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  // Site-relative: a single leading slash, but NOT "//" (protocol-relative).
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    // Reject a backslash trick ("/\evil.com") that some parsers normalise to "//".
    if (trimmed.startsWith("/\\")) return null;
    return trimmed.slice(0, 2000);
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return parsed.toString().slice(0, 2000);
}

/** A slug: lowercase letters, digits and single hyphens. */
export function cleanSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export type ColorOption = { name: string; hex: string };

/**
 * Validate a colour list. `hex` must be a literal #rgb / #rrggbb — never a CSS
 * expression, `url(...)`, or `var(...)`, all of which can be used to smuggle a
 * payload into a style attribute.
 */
export function cleanColors(input: unknown): ColorOption[] {
  if (!Array.isArray(input)) return [];
  const out: ColorOption[] = [];
  for (const raw of input.slice(0, 20)) {
    if (!raw || typeof raw !== "object") continue;
    const name = cleanText((raw as { name?: unknown }).name as string, 60);
    const hexRaw = (raw as { hex?: unknown }).hex;
    if (typeof hexRaw !== "string") continue;
    const hex = hexRaw.trim().toLowerCase();
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(hex)) continue;
    if (!name) continue;
    out.push({ name, hex });
  }
  return out;
}

/** Validate a size list: short plain strings, no markup. */
export function cleanSizes(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const raw of input.slice(0, 40)) {
    if (typeof raw !== "string") continue;
    const s = cleanText(raw, 30);
    if (s) out.push(s);
  }
  return out;
}

export type OpeningHours = { day: string; hours: string };

export function cleanHours(input: unknown): OpeningHours[] {
  if (!Array.isArray(input)) return [];
  const out: OpeningHours[] = [];
  for (const raw of input.slice(0, 14)) {
    if (!raw || typeof raw !== "object") continue;
    const day = cleanText((raw as { day?: unknown }).day as string, 40);
    const hours = cleanText((raw as { hours?: unknown }).hours as string, 40);
    if (day && hours) out.push({ day, hours });
  }
  return out;
}
