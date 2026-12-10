import type { MiddlewareHandler } from "hono";
import { secureHeaders } from "hono/secure-headers";

export type SecurityHeaderOptions = {
  isProd: boolean;
  frameAncestors: string[];
};

const SELF = "'self'";

export function securityHeaders(options: SecurityHeaderOptions): MiddlewareHandler {
  const selfOnly = options.frameAncestors.length === 1 && options.frameAncestors[0] === SELF;
  return secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: [SELF],
      scriptSrc: [SELF],
      styleSrc: [SELF, "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: [SELF, "https://fonts.gstatic.com", "data:"],
      imgSrc: [SELF, "data:", "https:"],
      connectSrc: [SELF],
      frameSrc: ["https://www.openstreetmap.org"],
      objectSrc: ["'none'"],
      baseUri: [SELF],
      formAction: [SELF],
      frameAncestors: options.frameAncestors,
    },
    strictTransportSecurity: options.isProd ? "max-age=63072000; includeSubDomains" : false,
    xContentTypeOptions: "nosniff",
    xFrameOptions: selfOnly ? "SAMEORIGIN" : false,
    referrerPolicy: "strict-origin-when-cross-origin",
    permissionsPolicy: {
      camera: [],
      microphone: [],
      geolocation: [],
      payment: [],
      usb: [],
    },
  });
}

export type OriginCheckInput = {
  origin: string | undefined;
  secFetchSite: string | undefined;
  hosts: Array<string | undefined>;
  allowedOrigins: string[];
};

/**
 * A state-changing request is trusted when its Origin is this site (matched on
 * Host / X-Forwarded-Host) or an explicitly allowed origin. Without an Origin
 * header it is trusted only if the browser did not mark it cross-site.
 */
export function isTrustedOrigin(input: OriginCheckInput): boolean {
  if (!input.origin) {
    return input.secFetchSite !== "cross-site";
  }
  let parsed: URL;
  try {
    parsed = new URL(input.origin);
  } catch {
    return false;
  }
  if (input.allowedOrigins.includes(parsed.origin)) return true;
  const originHost = parsed.host.toLowerCase();
  return input.hosts.some((host) => host?.trim().toLowerCase() === originHost);
}

export function parseAllowedOrigins(raw: string): string[] {
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => {
      try {
        return [new URL(entry).origin];
      } catch {
        return [];
      }
    });
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function originGuard(options: { enforce: boolean; allowedOrigins: string[] }): MiddlewareHandler {
  return async (c, next) => {
    if (!options.enforce || SAFE_METHODS.has(c.req.method)) return next();
    const trusted = isTrustedOrigin({
      origin: c.req.header("origin"),
      secFetchSite: c.req.header("sec-fetch-site"),
      hosts: [c.req.header("x-forwarded-host")?.split(",")[0], c.req.header("host")],
      allowedOrigins: options.allowedOrigins,
    });
    if (trusted) return next();
    console.warn(
      `[security] blocked ${c.req.method} ${c.req.path} from origin "${c.req.header("origin") ?? "none"}". ` +
        "If this is your own site behind a proxy, add its public URL to ALLOWED_ORIGINS.",
    );
    return c.text("Forbidden: request origin not allowed.", 403);
  };
}
