// GET /api/brief?id=<id>              -> client: title, language, questions, saved answers
// GET /api/brief?id=<id>&token=<tok>  -> freelancer: the same, checked against the owner token
// An unknown or expired id returns 404 { error: "expired" } so the page can show a friendly message.

import { getRedis, getBrief, getAnswers, isOwner, publicView } from "./_lib/store.js";
import { rateLimited, tooMany, noDatabase, serverError, onlyMethod } from "./_lib/http.js";

export default async function handler(req, res) {
  if (onlyMethod(req, res, "GET")) return;
  res.setHeader("Cache-Control", "no-store");
  const redis = getRedis();
  if (!redis) return noDatabase(res);
  if (await rateLimited(redis, req, "read")) return tooMany(res);

  const id = String(req.query?.id || "");
  const token = req.query?.token;

  try {
    const record = await getBrief(redis, id);
    if (!record) return res.status(404).json({ error: "expired" });
    // A token was sent but it is wrong: refuse instead of quietly falling back to the client view.
    if (token !== undefined && !isOwner(record, String(token))) {
      return res.status(403).json({ error: "This link does not belong to you." });
    }
    const answers = await getAnswers(redis, id);
    return res.status(200).json({ ...publicView(record, answers), owner: token !== undefined });
  } catch {
    return serverError(res);
  }
}
