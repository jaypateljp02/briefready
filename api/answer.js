// POST /api/answer  { id, qid, text }
// The client saves one answer. The server runs the same deterministic answer verifier
// (src/core/answers.js) and stores the result; the browser's opinion is never trusted.
// The field used for checking comes from the stored question, not from the request.

import { getRedis, getBrief, saveAnswer } from "./_lib/store.js";
import { readJson, rateLimited, tooMany, noDatabase, serverError, onlyMethod } from "./_lib/http.js";
import { verifyAnswer, MAX_ANSWER_CHARS } from "../src/core/answers.js";

export default async function handler(req, res) {
  if (onlyMethod(req, res, "POST")) return;
  const redis = getRedis();
  if (!redis) return noDatabase(res);
  if (await rateLimited(redis, req, "write")) return tooMany(res);

  const body = readJson(req);
  const text = String(body.text ?? "").trim();
  if (text.length > MAX_ANSWER_CHARS) {
    return res.status(413).json({ error: `Please keep the answer under ${MAX_ANSWER_CHARS} characters.` });
  }

  try {
    const record = await getBrief(redis, String(body.id || ""));
    if (!record) return res.status(404).json({ error: "expired" });
    if (record.closed) return res.status(409).json({ error: "closed" });
    const question = record.questions.find((q) => q.qid === body.qid);
    if (!question) return res.status(400).json({ error: "Unknown question." });

    const verdict = verifyAnswer(question.field, text, record.language);
    const answer = { text, ...verdict, answeredAt: Date.now() };
    await saveAnswer(redis, record, question.qid, answer);
    return res.status(200).json(answer);
  } catch {
    return serverError(res);
  }
}
