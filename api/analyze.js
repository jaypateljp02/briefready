// Vercel serverless function: POST /api/analyze  { "request": "..." }
// Calls Gemini, then runs every result through the verifier before returning it.
// If Gemini fails, it still returns a rule-only review so the app never breaks.

import { buildPrompt, RESPONSE_SCHEMA } from "../src/core/prompt.js";
import { buildReview } from "../src/core/verifier.js";
import { MAX_INPUT_CHARS } from "../src/core/rules.js";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const TIMEOUT_MS = 25000;

async function callGemini(request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const body = {
    contents: [{ role: "user", parts: [{ text: buildPrompt(request) }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) throw new Error("Bad JSON shape");
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST" });
  }
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const request = String(body?.request || "").trim();
  if (request.length < 5) return res.status(400).json({ error: "Please paste a project request (at least a few words)." });
  if (request.length > MAX_INPUT_CHARS) return res.status(413).json({ error: `Request is too long. Limit is ${MAX_INPUT_CHARS} characters.` });

  let ai = null;
  let warning = null;
  for (let attempt = 1; attempt <= 2 && !ai; attempt++) {
    try {
      ai = await callGemini(request);
    } catch (err) {
      warning = `AI unavailable (${err.message}). Showing rule-based review only.`;
    }
  }

  const review = buildReview(request, ai);
  if (ai) warning = null;
  // Nothing is stored or logged: the request only lives for this call.
  return res.status(200).json({ ...review, warning });
}
