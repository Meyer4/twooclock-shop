import type { Context } from "hono";
import { MEDIA_ID_PATTERN } from "../shared/media";
import { getMedia } from "./db";

export async function serveMedia(c: Context): Promise<Response> {
  const id = c.req.param("id") ?? "";
  if (!MEDIA_ID_PATTERN.test(id)) return c.text("not found", 404);
  try {
    const row = await getMedia(id);
    if (!row) return c.text("not found", 404);
    const body = Buffer.from(row.dataBase64, "base64");
    return new Response(body, {
      status: 200,
      headers: {
        "content-type": row.mime,
        "content-length": String(body.length),
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[media] read failed", error);
    return c.text("unavailable", 503);
  }
}
