// Shared Gemini call used by /api/analyze and /api/translate.
// Asks for JSON that matches a schema, retries on busy/timeout errors, falls back to a
// second model, and stops within a time budget. Never logs the text it sends.

// First model is the fastest; the second is a fallback for when Google reports high demand.
const MODELS = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const RETRY_DELAY_MS = 600;

export class GeminiError extends Error {
  constructor(message, retryable) {
    super(message);
    this.retryable = retryable;
  }
}

// check(parsed) returns true if the JSON has the expected shape.
async function callGemini(prompt, schema, check, model, timeoutMs) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("GEMINI_API_KEY is not set", false);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: schema },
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
    if (!parsed || !check(parsed)) throw new GeminiError("Bad JSON shape", true);
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

// Tries the models in turn (then the first again) until one answers or the time budget runs out.
// Returns { json, error }: json is null if every attempt failed.
export async function generateJson(prompt, schema, check, { attemptMs = 12000, budgetMs = 28000 } = {}) {
  const start = Date.now();
  const plan = MODELS.length > 1 ? [...MODELS, MODELS[0]] : [MODELS[0], MODELS[0]];
  let lastError = null;
  for (let i = 0; i < plan.length; i++) {
    const remaining = budgetMs - (Date.now() - start);
    if (remaining < 3000) break;
    try {
      return { json: await callGemini(prompt, schema, check, plan[i], Math.min(attemptMs, remaining)), error: null };
    } catch (err) {
      lastError = err;
      if (!err.retryable) break;
      if (i < plan.length - 1) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  }
  return { json: null, error: lastError };
}
