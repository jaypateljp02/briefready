// Small helpers shared by the client-link routes.

import crypto from "node:crypto";

export const LIMITS = { read: 60, write: 30 }; // requests per visitor per minute

export function readBody(req) {
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  return body && typeof body === "object" ? body : {};
}

function clientIp(req) {
  const fwd = req.headers?.["x-forwarded-for"];
  return String(fwd || req.headers?.["x-real-ip"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
}

// Rate limit stored in Redis, so it holds across all server instances.
// The IP is hashed: no raw IP address is ever stored. The counter expires after a minute.
export async function rateLimited(db, req, kind) {
  const ipHash = crypto.createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 16);
  const minute = Math.floor(Date.now() / 60000);
  const key = `rl:${kind}:${ipHash}:${minute}`;
  try {
    const n = await db.incr(key);
    if (n === 1) await db.expire(key, 60);
    return n > LIMITS[kind];
  } catch {
    return false; // If the counter fails, do not block real users.
  }
}

// Every route answers with JSON and nothing is cached by browsers or proxies.
export function send(res, status, data) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(data);
}

export function onlyMethod(req, res, method) {
  if (req.method === method) return false;
  res.setHeader("Allow", method);
  send(res, 405, { error: `Use ${method}` });
  return true;
}

export function baseUrl(req) {
  const host = req.headers?.["x-forwarded-host"] || req.headers?.host || "localhost";
  const proto = req.headers?.["x-forwarded-proto"] || (String(host).startsWith("localhost") ? "http" : "https");
  return `${String(proto).split(",")[0]}://${String(host).split(",")[0]}`;
}

export const NOT_SET_UP = { error: "Sharing is not set up yet (database not connected)." };
export const TOO_MANY = { error: "Too many requests. Please wait a minute and try again." };
