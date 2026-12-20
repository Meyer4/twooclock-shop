import "dotenv/config"; // load .env into process.env before env.ts reads it.
// No-op when .env is absent (platform injects real env) and never overrides
// already-set vars — so it's safe in prod. MUST stay the first import.
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveAppStorage } from "./storage";
import { getJob } from "./jobs";
import { mountClient } from "./serve";
import { env } from "./env";
import { verifyJobRequest } from "./job-signature";
import { pingDatabase } from "../db";
import { decorateHtml, serveRobots, serveSitemap } from "../page-meta";
import { serveMedia } from "../media-route";
import { originGuard, parseAllowedOrigins, securityHeaders } from "./security";

// Single process: tRPC API + scoped storage proxy + job callbacks + (prod) SPA.
const app = new Hono();

app.use(
  "*",
  securityHeaders({
    isProd: env.isProd,
    frameAncestors: env.config("FRAME_ANCESTORS", "'self'").split(/\s+/).filter(Boolean),
  }),
);

app.get("/api/health", async (c) => {
  try {
    await pingDatabase();
    return c.json({ ok: true, db: true });
  } catch (error) {
    console.error("[health] database check failed", error);
    return c.json({ ok: false, db: false }, 503);
  }
});

app.get("/sitemap.xml", (c) => serveSitemap(c));
app.get("/robots.txt", (c) => serveRobots(c));
app.get("/media/:id", (c) => serveMedia(c));

// Cookies are SameSite=None in production (the app may be embedded), so state-
// changing API calls must prove they come from this site.
app.use(
  "/trpc/*",
  originGuard({
    enforce: env.isProd,
    allowedOrigins: parseAllowedOrigins(env.config("ALLOWED_ORIGINS", "")),
  }),
);

// tRPC — all app business endpoints live under /trpc (agent writes routers.ts).
app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, c) => createContext(c),
  }),
);

// Scoped per-app file storage (DESIGN §5.6): 307 → short-lived signed S3 URL.
app.all("/app-storage/*", (c) => serveAppStorage(c));

// Scheduled-job callback. Disabled unless JOB_SIGNING_SECRET is set; when it is,
// every call must carry a valid, fresh, single-use HMAC-SHA256 signature.
app.post("/api/_jobs/:name", async (c) => {
  const name = c.req.param("name");
  const body = await c.req.text();
  const verdict = verifyJobRequest({
    secret: env.config("JOB_SIGNING_SECRET", ""),
    name,
    timestamp: c.req.header("x-platform-timestamp"),
    signature: c.req.header("x-platform-signature"),
    body,
  });
  if (!verdict.ok) {
    if (verdict.reason === "disabled") return c.text("not found", 404);
    return c.text("unauthorized", 401);
  }
  const handler = getJob(name);
  if (!handler) return c.text("no such job", 404);
  try {
    await handler();
    return c.json({ ok: true });
  } catch (err) {
    console.error(`[jobs] "${name}" failed`, err);
    return c.text("job failed", 500);
  }
});

// Client: prod serves built SPA here; dev is served by Vite (which proxies API).
mountClient(app, decorateHtml);

const port = env.isProd ? env.port : env.apiPort;
serve({ fetch: app.fetch, port });
// eslint-disable-next-line no-console
console.log(`[server] listening on :${port} (${env.isProd ? "prod" : "dev-api"})`);
