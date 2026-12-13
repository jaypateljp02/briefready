// POST /api/close  { id, token }
// Freelancer stops new answers. Existing answers stay readable until the 7-day expiry.

import { getRedis, getBrief, isOwner, closeBrief } from "./_lib/store.js";
import { readJson, rateLimited, tooMany, noDatabase, serverError, onlyMethod } from "./_lib/http.js";

export default async function handler(req, res) {
  if (onlyMethod(req, res, "POST")) return;
  const redis = getRedis();
  if (!redis) return noDatabase(res);
  if (await rateLimited(redis, req, "write")) return tooMany(res);

  const body = readJson(req);
  try {
    const record = await getBrief(redis, String(body.id || ""));
    if (!record) return res.status(404).json({ error: "expired" });
    if (!isOwner(record, body.token)) return res.status(403).json({ error: "This link does not belong to you." });
    if (!record.closed) await closeBrief(redis, record);
    return res.status(200).json({ closed: true });
  } catch {
    return serverError(res);
  }
}
