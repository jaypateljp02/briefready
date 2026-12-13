// POST /api/share  { title, language, questions: [{ field, question }] }
// Freelancer creates a client answer link. Returns { id, ownerToken, clientUrl, expiresAt }.
// The client never sees the original request: only the title and the questions are stored.

import { getRedis, createBrief } from "./_lib/store.js";
import { readJson, rateLimited, tooMany, noDatabase, serverError, onlyMethod } from "./_lib/http.js";
import { FIELD_IDS } from "../src/core/rules.js";
import { isLanguage } from "../src/core/i18n.js";

const MAX_QUESTIONS = 12;
const MAX_QUESTION_CHARS = 300;
const MAX_TITLE_CHARS = 80;

export default async function handler(req, res) {
  if (onlyMethod(req, res, "POST")) return;
  const redis = getRedis();
  if (!redis) return noDatabase(res);
  if (await rateLimited(redis, req, "write")) return tooMany(res);

  const body = readJson(req);
  const questions = (Array.isArray(body.questions) ? body.questions : [])
    .map((q) => ({ field: String(q?.field || ""), question: String(q?.question || "").trim() }))
    .filter((q) => q.question)
    .map((q, i) => ({
      qid: `q${i + 1}`,
      field: FIELD_IDS.includes(q.field) ? q.field : "other",
      question: q.question,
    }));

  if (!questions.length) return res.status(400).json({ error: "Add at least one question before sharing." });
  if (questions.length > MAX_QUESTIONS) return res.status(400).json({ error: `Please share at most ${MAX_QUESTIONS} questions.` });
  if (questions.some((q) => q.question.length > MAX_QUESTION_CHARS)) {
    return res.status(413).json({ error: `Each question must be under ${MAX_QUESTION_CHARS} characters.` });
  }

  const title = String(body.title || "").trim().slice(0, MAX_TITLE_CHARS); // may be empty: the page then shows a generic heading
  const language = isLanguage(body.language) ? body.language : "en";

  try {
    const { id, ownerToken, expiresAt } = await createBrief(redis, { title, language, questions });
    const proto = String(req.headers?.["x-forwarded-proto"] || "https").split(",")[0];
    const host = req.headers?.host || "localhost";
    return res.status(200).json({ id, ownerToken, clientUrl: `${proto}://${host}/?c=${id}`, expiresAt, questions });
  } catch {
    return serverError(res);
  }
}
