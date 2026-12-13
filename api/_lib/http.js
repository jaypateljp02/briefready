// Small helpers shared by the share/brief/answer/close routes.

import { createHash } from "node:crypto";

export function readJson(req) {
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  return body && typeof body === "object" ? body : {};
}

export function clientIp(req) {
  const fwd = req.headers?.["x-forwarded-for"];
  return String(fwd || req.headers?.["x-real-ip"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
}

// Per-visitor rate limit kept in Redis, so it holds across all server instances
// (the in-memory limit in analyze.js only sees one instance).
// One counter per visitor per minute; the IP is hashed so no raw IP is stored.
// "read" is higher because the freelancer's screen polls every 4 seconds.
export const LIMITS = { read: 60, write: 30 };

export async function rateLimited(redis, req, bucket) {
  const ip = createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 16);
  const minute = Math.floor(Date.now() / 60000);
  const key = `rl:${bucket}:${ip}:${minute}`;
  try {
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 60);
    return count > LIMITS[bucket];
  } catch {
    return false; // If the counter fails, don't block real users; the route itself will report any outage.
  }
}

export function tooMany(res) {
  res.setHeader("Retry-After", "60");
  return res.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
}

export function noDatabase(res) {
  return res.status(503).json({ error: "Sharing is not available right now. Everything else still works; please copy the questions instead." });
}

export function serverError(res) {
  return res.status(500).json({ error: "Something went wrong. Please try again." });
}

export function onlyMethod(req, res, method) {
  if (req.method === method) return false;
  res.setHeader("Allow", method);
  res.status(405).json({ error: `Use ${method}` });
  return true;
}
