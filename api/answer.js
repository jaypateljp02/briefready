// POST /api/answer  { id, qid, text }
// The client saves one answer. It goes through the same kind of fixed-rule check as
// the rest of BriefReady (verifyAnswer), and the result is stored with the answer.

import { getRedis, getBrief, saveAnswer, ID_PATTERN } from "./_lib/store.js";
import { readBody, rateLimited, send, onlyMethod, NOT_SET_UP, TOO_MANY } from "./_lib/http.js";
import { verifyAnswer, MAX_ANSWER_CHARS } from "../src/core/answers.js";

export default async function handler(req, res) {
  if (onlyMethod(req, res, "POST")) return;
  const db = getRedis();
  if (!db) return send(res, 503, NOT_SET_UP);
  if (await rateLimited(db, req, "write")) return send(res, 429, TOO_MANY);

  const body = readBody(req);
  const id = String(body.id || "");
  const qid = String(body.qid || "");
  if (typeof body.text !== "string") return send(res, 400, { error: "Answer text is required." });
  const text = body.text.trim();
  if (text.length > MAX_ANSWER_CHARS) return send(res, 413, { error: `Please keep your answer under ${MAX_ANSWER_CHARS} characters.` });
  if (!ID_PATTERN.test(id)) return send(res, 404, { error: "expired" });

  try {
    const record = await getBrief(db, id);
    if (!record) return send(res, 404, { error: "expired" });
    if (record.closed) return send(res, 409, { error: "closed" });
    const question = record.questions.find((q) => q.qid === qid);
    if (!question) return send(res, 400, { error: "Unknown question." });

    const check = verifyAnswer(question.field, text, record.language);
    const answer = { text, status: check.status, code: check.code, reason: check.reason, answeredAt: Date.now() };
    if (check.term) answer.term = check.term;
    await saveAnswer(db, record, qid, answer);
    return send(res, 200, { qid, ...answer });
  } catch {
    return send(res, 502, { error: "Could not save. Please try again." });
  }
}
