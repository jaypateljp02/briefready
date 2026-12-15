// POST /api/share  { title, language, questions: [{ field, question }] }
// The freelancer creates a client link. Returns { id, ownerToken, clientUrl, expiresAt }.
// ownerToken is shown only once; the server keeps just its hash.

import { getRedis, createBrief, newId, newToken, hashToken, TTL_SECONDS } from "./_lib/store.js";
import { readBody, rateLimited, send, onlyMethod, baseUrl, NOT_SET_UP, TOO_MANY } from "./_lib/http.js";
import { FIELD_IDS } from "../src/core/rules.js";
import { LANGUAGES } from "../src/core/i18n.js";

export const MAX_QUESTIONS = 12;
export const MAX_QUESTION_CHARS = 400; // Devanagari questions with quoted words run longer
export const MAX_TITLE_CHARS = 80;

export default async function handler(req, res) {
  if (onlyMethod(req, res, "POST")) return;
  const db = getRedis();
  if (!db) return send(res, 503, NOT_SET_UP);
  if (await rateLimited(db, req, "write")) return send(res, 429, TOO_MANY);

  const body = readBody(req);
  const raw = Array.isArray(body.questions) ? body.questions : [];
  const questions = raw
    .filter((q) => q && typeof q.question === "string" && q.question.trim())
    .map((q, i) => ({
      qid: `q${i + 1}`,
      field: FIELD_IDS.includes(q.field) ? q.field : "other",
      question: q.question.trim().slice(0, MAX_QUESTION_CHARS),
    }));
  if (!questions.length) return send(res, 400, { error: "Add at least one question before sending." });
  if (questions.length > MAX_QUESTIONS) return send(res, 400, { error: `Please send at most ${MAX_QUESTIONS} questions.` });

  const title = String(body.title || "").trim().slice(0, MAX_TITLE_CHARS) || "Your project";
  const language = LANGUAGES.includes(body.language) ? body.language : "en";
  const now = Math.floor(Date.now() / 1000);
  const id = newId();
  const ownerToken = newToken();

  // Only the title and questions are stored: never the original request or the freelancer's notes.
  const record = {
    id,
    createdAt: now,
    expiresAt: now + TTL_SECONDS,
    title,
    language,
    questions,
    ownerTokenHash: hashToken(ownerToken),
    closed: false,
  };
  try {
    await createBrief(db, record);
  } catch {
    return send(res, 502, { error: "Could not create the link. Please try again." });
  }
  return send(res, 201, { id, ownerToken, clientUrl: `${baseUrl(req)}/?c=${id}`, expiresAt: record.expiresAt, questions });
}
