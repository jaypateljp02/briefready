// GET /api/brief?id=<id>            -> the client's view: title, language, questions, saved answers
// GET /api/brief?id=<id>&token=<t>  -> the freelancer's view (token checked against the stored hash)
// Neither view ever contains the owner token hash.

import { getRedis, getBrief, getAnswers, tokenMatches, ID_PATTERN } from "./_lib/store.js";
import { rateLimited, send, onlyMethod, NOT_SET_UP, TOO_MANY } from "./_lib/http.js";

export default async function handler(req, res) {
  if (onlyMethod(req, res, "GET")) return;
  const db = getRedis();
  if (!db) return send(res, 503, NOT_SET_UP);
  if (await rateLimited(db, req, "read")) return send(res, 429, TOO_MANY);

  const id = String(req.query?.id || "");
  const token = req.query?.token;
  if (!ID_PATTERN.test(id)) return send(res, 404, { error: "expired" });

  let record, answers;
  try {
    record = await getBrief(db, id);
    if (!record) return send(res, 404, { error: "expired" });
    if (token !== undefined && !tokenMatches(String(token), record.ownerTokenHash)) {
      return send(res, 403, { error: "This link does not belong to you." });
    }
    answers = await getAnswers(db, id);
  } catch {
    return send(res, 502, { error: "Could not load. Please try again." });
  }

  return send(res, 200, {
    id,
    title: record.title,
    language: record.language,
    questions: record.questions,
    answers,
    closed: Boolean(record.closed),
    expiresAt: record.expiresAt,
    owner: token !== undefined,
  });
}
