// Vercel serverless function: POST /api/analyze  { "request": "..." }
// Calls Gemini, then runs every result through the verifier before returning it.
// If Gemini fails, it still returns a rule-only review so the app never breaks.

import { buildPrompt, buildThreadPrompt, RESPONSE_SCHEMA } from "../src/core/prompt.js";
import { buildReview } from "../src/core/verifier.js";
import { MAX_INPUT_CHARS } from "../src/core/rules.js";
import { parseThread, threadLimitError, MAX_THREAD_CHARS } from "../src/core/thread.js";

// First model is the fastest; the second is a fallback for when Google reports high demand.
const MODELS = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const ATTEMPT_TIMEOUT_MS = 12000;
const TOTAL_BUDGET_MS = 28000;
const RETRY_DELAY_MS = 600;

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

class GeminiError extends Error {
  constructor(message, retryable) {
    super(message);
    this.retryable = retryable;
  }
}

async function callGemini(prompt, model, timeoutMs) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("GEMINI_API_KEY is not set", false);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch (err) {
      throw new GeminiError(err.name === "AbortError" ? "timed out" : err.message, true);
    }
    if (!res.ok) throw new GeminiError(`Gemini HTTP ${res.status}`, res.status === 429 || res.status >= 500);
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new GeminiError("Bad JSON", true);
    }
    if (!parsed || !Array.isArray(parsed.items)) throw new GeminiError("Bad JSON shape", true);
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

// Tries the models in turn (then the first again) until one answers or the time budget runs out.
async function analyzeWithFallback(prompt, attemptMs = ATTEMPT_TIMEOUT_MS) {
  const start = Date.now();
  const plan = MODELS.length > 1 ? [...MODELS, MODELS[0]] : [MODELS[0], MODELS[0]];
  let lastError = null;
  for (let i = 0; i < plan.length; i++) {
    const remaining = TOTAL_BUDGET_MS - (Date.now() - start);
    if (remaining < 3000) break;
    try {
      return { ai: await callGemini(prompt, plan[i], Math.min(attemptMs, remaining)), error: null };
    } catch (err) {
      lastError = err;
      if (!err.retryable) break;
      if (i < plan.length - 1) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  }
  return { ai: null, error: lastError };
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
  const { ai, error } = isThread
    ? await analyzeWithFallback(buildThreadPrompt(messages), 18000)
    : await analyzeWithFallback(buildPrompt(request));
  const warning = ai ? null : `AI unavailable (${error?.message || "no response"}). Showing rule-based review only.`;

  const review = buildReview(request, ai, { messages });
  // Nothing is stored or logged: the request only lives for this call.
  return res.status(200).json({ ...review, warning });
}
