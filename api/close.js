// POST /api/close  { id, token }
// The freelancer stops the link from accepting new answers. Answers already saved stay readable.

import { getRedis, getBrief, saveBrief, tokenMatches, ID_PATTERN } from "./_lib/store.js";
import { readBody, rateLimited, send, onlyMethod, NOT_SET_UP, TOO_MANY } from "./_lib/http.js";

export default async function handler(req, res) {
  if (onlyMethod(req, res, "POST")) return;
  const db = getRedis();
  if (!db) return send(res, 503, NOT_SET_UP);
  if (await rateLimited(db, req, "write")) return send(res, 429, TOO_MANY);

  const body = readBody(req);
  const id = String(body.id || "");
  if (!ID_PATTERN.test(id)) return send(res, 404, { error: "expired" });

  try {
    const record = await getBrief(db, id);
    if (!record) return send(res, 404, { error: "expired" });
    if (!tokenMatches(body.token, record.ownerTokenHash)) return send(res, 403, { error: "This link does not belong to you." });
    if (!record.closed) await saveBrief(db, { ...record, closed: true }); // same expiry time as before
    return send(res, 200, { closed: true });
  } catch {
    return send(res, 502, { error: "Could not close the link. Please try again." });
  }
}
