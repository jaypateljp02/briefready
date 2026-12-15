// Run with: node --test
// Reliability of the shared Gemini call: busy model -> second model; everything down -> { json: null }.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateJson } from "../api/_lib/gemini.js";
import analyze from "../api/analyze.js";

const ok = (obj) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }) });
const busy = () => ({ ok: false, status: 503, json: async () => ({}) });

function fakeGemini(replies) {
  const models = [];
  globalThis.fetch = async (url) => {
    models.push(url.match(/models\/([^:]+):/)[1]);
    const next = replies.shift();
    return typeof next === "function" ? next() : next;
  };
  return models;
}

test("busy first model: the second model answers", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  const models = fakeGemini([busy(), ok({ items: [] })]);
  const { json, error } = await generateJson("p", {}, (j) => Array.isArray(j.items));
  assert.deepEqual(json, { items: [] });
  assert.equal(error, null);
  assert.deepEqual(models, ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
});

test("wrong JSON shape counts as a failure and is retried", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  const models = fakeGemini([ok({ nope: 1 }), ok({ items: [1] })]);
  const { json } = await generateJson("p", {}, (j) => Array.isArray(j.items));
  assert.deepEqual(json, { items: [1] });
  assert.equal(models.length, 2);
});

test("every model busy: no JSON, no crash, at most 3 attempts", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  const models = fakeGemini([busy(), busy(), busy(), busy()]);
  const { json, error } = await generateJson("p", {}, () => true);
  assert.equal(json, null);
  assert.match(error.message, /503/);
  assert.equal(models.length, 3);
});

test("a bad key (403) is not retried", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  const models = fakeGemini([{ ok: false, status: 403, json: async () => ({}) }, ok({ items: [] })]);
  const { json } = await generateJson("p", {}, () => true);
  assert.equal(json, null);
  assert.equal(models.length, 1);
});

test("/api/analyze with Gemini down still returns a rules-only review with a warning", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  fakeGemini([busy(), busy(), busy()]);
  const res = { statusCode: 200, headers: {}, body: null, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.statusCode = c; return this; }, json(d) { this.body = d; return this; } };
  await analyze({ method: "POST", headers: { "x-forwarded-for": "10.9.9.9" }, body: { request: "Need a bakery website quickly, budget is tight." } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.mode, "rules-only");
  assert.ok(res.body.warning);
  assert.equal(res.body.counts.confirmed, 0, "nothing is Confirmed without the AI's quotes");
  assert.ok(res.body.items.some((i) => i.label === "Unclear"), "vague words are still flagged");
});
