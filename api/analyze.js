// Vercel serverless function: POST /api/analyze  { "request": "..." }
// Calls Gemini, then runs every result through the verifier before returning it.
// If Gemini fails, it still returns a rule-only review so the app never breaks.

import { buildPrompt, buildThreadPrompt, RESPONSE_SCHEMA } from "../src/core/prompt.js";
import { buildReview } from "../src/core/verifier.js";
import { MAX_INPUT_CHARS } from "../src/core/rules.js";
import { parseThread, threadLimitError, MAX_THREAD_CHARS } from "../src/core/thread.js";
import { generateJson } from "./_lib/gemini.js";

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60000;
// Per-instance and in memory: a best-effort guard against quota abuse, not a hard limit.
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  for (const [k, times] of hits) {
    if (times[times.length - 1] <= now - RATE_WINDOW_MS) hits.delete(k);
  }
  const recent = (hits.get(ip) || []).filter((t) => t > now - RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) return true;
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

function clientIp(req) {
  const fwd = req.headers?.["x-forwarded-for"];
  return String(fwd || req.headers?.["x-real-ip"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST" });
  }
  if (rateLimited(clientIp(req))) {
    res.setHeader("Retry-After", "60");
    return res.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
  }
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const request = String(body?.request || "").trim();
  const isThread = body?.mode === "thread";
  if (request.length < 5) return res.status(400).json({ error: "Please paste a project request (at least a few words)." });

  // A conversation is split into messages here, on the server, with the same parser the tests cover.
  let messages = null;
  if (isThread) {
    messages = parseThread(request);
    const limitError = threadLimitError(request, messages);
    if (limitError) return res.status(request.length > MAX_THREAD_CHARS ? 413 : 400).json({ error: limitError });
  } else if (request.length > MAX_INPUT_CHARS) {
    return res.status(413).json({ error: `Request is too long. Limit is ${MAX_INPUT_CHARS} characters.` });
  }

  // Conversations produce longer answers, so each AI attempt may take a little longer.
  const prompt = isThread ? buildThreadPrompt(messages) : buildPrompt(request);
  const { json: ai, error } = await generateJson(prompt, RESPONSE_SCHEMA, (j) => Array.isArray(j.items), {
    attemptMs: isThread ? 18000 : 12000,
  });
  const warning = ai ? null : `AI unavailable (${error?.message || "no response"}). Showing rule-based review only.`;

  const review = buildReview(request, ai, { messages });
  // Nothing is stored or logged: the request only lives for this call.
  return res.status(200).json({ ...review, warning });
}
