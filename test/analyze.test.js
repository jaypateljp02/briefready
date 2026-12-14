// Run with: node --test
// /api/analyze without an AI key: checks input handling and conversation mode (rule-only).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildThreadPrompt } from "../src/core/prompt.js";
import { parseThread } from "../src/core/thread.js";

delete process.env.GEMINI_API_KEY;
const { default: analyze } = await import("../api/analyze.js");

let n = 0;
async function call(body) {
  const req = { method: "POST", body, headers: { "x-forwarded-for": `10.1.0.${++n}` } };
  const res = { statusCode: 200, headers: {}, body: null, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.statusCode = c; return this; }, json(d) { this.body = d; return this; } };
  await analyze(req, res);
  return res;
}

const THREAD = "12/12/26, 10:15 pm - Priya: Need a website for my bakery ASAP\n12/12/26, 10:20 pm - Jay: Sure\n13/12/26, 9:02 am - Priya: Budget is tight";

test("conversation mode returns the parsed messages", async () => {
  const res = await call({ request: THREAD, mode: "thread" });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.mode, "rules-only");
  assert.equal(res.body.messages.length, 3);
  assert.equal(res.body.messages[2].author, "Priya");
  const asap = res.body.items.find((i) => i.quote === "ASAP");
  assert.equal(asap.message, 1, "vague words know their message");
});

test("conversation limits: 12,000 characters, not the single-message 6,000", async () => {
  const long = Array.from({ length: 50 }, (_, i) => `12/12/26, 10:${String(i).padStart(2, "0")} pm - Priya: ${"x".repeat(150)}`).join("\n");
  assert.ok(long.length > 6000 && long.length < 12000);
  assert.equal((await call({ request: long, mode: "thread" })).statusCode, 200);
  assert.equal((await call({ request: long })).statusCode, 413);
  assert.equal((await call({ request: "y".repeat(12001), mode: "thread" })).statusCode, 413);
  const many = Array.from({ length: 61 }, (_, i) => `12/12/26, 9:00 pm - A: m${i}`).join("\n");
  assert.match((await call({ request: many, mode: "thread" })).body.error, /61 messages/);
});

test("single-message mode is unchanged", async () => {
  const res = await call({ request: "Need a modern bakery website quickly" });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.messages, undefined);
});

test("the conversation prompt numbers messages and keeps the data markers", () => {
  const p = buildThreadPrompt(parseThread(THREAD));
  assert.match(p, /\[M1\] \(Priya, 12\/12\/26, 10:15 pm\) Need a website for my bakery ASAP/);
  assert.match(p, /\[M3\] \(Priya, 13\/12\/26, 9:02 am\) Budget is tight/);
  assert.match(p, /<<<CONVERSATION_START>>>[\s\S]*<<<CONVERSATION_END>>>$/);
});
