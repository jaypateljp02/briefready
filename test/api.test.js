// Tests for the client answer link routes, using an in-memory fake of Redis.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setRedisForTests, TTL_SECONDS } from "../api/_lib/store.js";
import share from "../api/share.js";
import brief from "../api/brief.js";
import answer from "../api/answer.js";
import close from "../api/close.js";

// Minimal stand-in for the @upstash/redis commands we use. Records expiry times so tests can check them.
function fakeRedis() {
  const data = new Map();
  const expiry = new Map();
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  return {
    data, expiry,
    async set(k, v, opts = {}) { data.set(k, clone(v)); if (opts.exat) expiry.set(k, opts.exat); return "OK"; },
    async get(k) { return data.has(k) ? clone(data.get(k)) : null; },
    async hset(k, obj) { const h = data.get(k) || {}; Object.assign(h, clone(obj)); data.set(k, h); return 1; },
    async hgetall(k) { const h = data.get(k); return h && Object.keys(h).length ? clone(h) : null; },
    async expireat(k, sec) { expiry.set(k, sec); return 1; },
    async expire(k, sec) { expiry.set(k, Math.floor(Date.now() / 1000) + sec); return 1; },
    async incr(k) { const n = (data.get(k) || 0) + 1; data.set(k, n); return n; },
  };
}

async function call(handler, { method = "GET", body, query = {}, ip = "1.2.3.4" } = {}) {
  const req = { method, body, query, headers: { host: "test.local", "x-forwarded-for": ip } };
  const res = {
    statusCode: 200, headers: {}, body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
  await handler(req, res);
  return res;
}

const QUESTIONS = [
  { field: "deadline", question: "What exact date do you need this by?" },
  { field: "budget", question: "What budget range do you have in mind?" },
  { field: "pages", question: "Which pages do you need?" },
];

let redis;
beforeEach(() => {
  redis = fakeRedis();
  setRedisForTests(redis);
});

async function createShare() {
  const r = await call(share, { method: "POST", body: { title: "Bakery website", language: "en", questions: QUESTIONS } });
  assert.equal(r.statusCode, 200);
  return r.body;
}

test("share creates an unguessable id, a one-time owner token and a client URL", async () => {
  const s = await createShare();
  assert.match(s.id, /^[A-Za-z0-9_-]{16}$/);
  assert.ok(s.ownerToken.length >= 32);
  assert.equal(s.clientUrl, `https://test.local/?c=${s.id}`);
  const stored = redis.data.get(`brief:${s.id}`);
  assert.equal(stored.ownerToken, undefined, "token itself is never stored");
  assert.notEqual(stored.ownerTokenHash, s.ownerToken);
  assert.deepEqual(stored.questions.map((q) => q.qid), ["q1", "q2", "q3"]);
});

test("share rejects an empty question list and unknown fields become 'other'", async () => {
  assert.equal((await call(share, { method: "POST", body: { questions: [] } })).statusCode, 400);
  const r = await call(share, { method: "POST", body: { questions: [{ field: "hack", question: "Anything else?" }] } });
  assert.equal(r.body.questions[0].field, "other");
});

test("client answers are verified on the server; vague stays Unclear, dates become Confirmed", async () => {
  const s = await createShare();
  const vague = await call(answer, { method: "POST", body: { id: s.id, qid: "q1", text: "ASAP" } });
  assert.equal(vague.body.status, "Unclear");
  assert.match(vague.body.reason, /exact date/);
  const clear = await call(answer, { method: "POST", body: { id: s.id, qid: "q1", text: "20 January" } });
  assert.equal(clear.body.status, "Confirmed");
  const owner = await call(brief, { query: { id: s.id, token: s.ownerToken } });
  assert.equal(owner.body.answers.q1.text, "20 January", "latest answer wins");
  assert.equal(owner.body.answers.q1.status, "Confirmed");
});

test("the field comes from the stored question, not from the client", async () => {
  const s = await createShare();
  // A client cannot claim a looser field to get "tight" confirmed as a budget.
  const r = await call(answer, { method: "POST", body: { id: s.id, qid: "q2", field: "features", text: "budget is tight" } });
  assert.equal(r.body.status, "Unclear");
});

test("both keys expire 7 days after sharing", async () => {
  const s = await createShare();
  await call(answer, { method: "POST", body: { id: s.id, qid: "q2", text: "₹40,000" } });
  const expected = Math.floor(s.expiresAt / 1000);
  assert.equal(redis.expiry.get(`brief:${s.id}`), expected);
  assert.equal(redis.expiry.get(`brief:${s.id}:answers`), expected);
  assert.ok(Math.abs(s.expiresAt - Date.now() - TTL_SECONDS * 1000) < 5000);
});

test("a wrong token cannot read as the owner or close the link", async () => {
  const s = await createShare();
  assert.equal((await call(brief, { query: { id: s.id, token: "wrong-token" } })).statusCode, 403);
  assert.equal((await call(close, { method: "POST", body: { id: s.id, token: "wrong-token" } })).statusCode, 403);
  const view = await call(brief, { query: { id: s.id } });
  assert.equal(view.body.ownerTokenHash, undefined, "hash is never sent out");
});

test("unknown or malformed ids return 'expired'", async () => {
  assert.equal((await call(brief, { query: { id: "AAAAAAAAAAAAAAAA" } })).body.error, "expired");
  assert.equal((await call(brief, { query: { id: "../../etc" } })).statusCode, 404);
  assert.equal((await call(answer, { method: "POST", body: { id: "nope", qid: "q1", text: "hi" } })).statusCode, 404);
});

test("closing stops new answers but keeps old ones readable", async () => {
  const s = await createShare();
  await call(answer, { method: "POST", body: { id: s.id, qid: "q3", text: "Home, Menu, Contact" } });
  assert.equal((await call(close, { method: "POST", body: { id: s.id, token: s.ownerToken } })).statusCode, 200);
  const late = await call(answer, { method: "POST", body: { id: s.id, qid: "q1", text: "20 January" } });
  assert.equal(late.statusCode, 409);
  const view = await call(brief, { query: { id: s.id } });
  assert.equal(view.body.closed, true);
  assert.equal(view.body.answers.q3.status, "Confirmed");
});

test("answers over 500 characters and unknown questions are rejected", async () => {
  const s = await createShare();
  assert.equal((await call(answer, { method: "POST", body: { id: s.id, qid: "q1", text: "x".repeat(501) } })).statusCode, 413);
  assert.equal((await call(answer, { method: "POST", body: { id: s.id, qid: "q99", text: "hi" } })).statusCode, 400);
});

test("rate limit: polling allows 60 reads a minute, then 429", async () => {
  const s = await createShare();
  let last;
  for (let i = 0; i < 61; i++) last = await call(brief, { query: { id: s.id }, ip: "9.9.9.9" });
  assert.equal(last.statusCode, 429);
  // A different visitor is not affected.
  assert.equal((await call(brief, { query: { id: s.id }, ip: "8.8.8.8" })).statusCode, 200);
});

test("without a database the routes answer 503 with a clear message", async () => {
  setRedisForTests(null);
  const saved = [process.env.KV_REST_API_URL, process.env.UPSTASH_REDIS_REST_URL];
  delete process.env.KV_REST_API_URL;
  delete process.env.UPSTASH_REDIS_REST_URL;
  const r = await call(share, { method: "POST", body: { questions: QUESTIONS } });
  assert.equal(r.statusCode, 503);
  assert.match(r.body.error, /not available/);
  if (saved[0]) process.env.KV_REST_API_URL = saved[0];
  if (saved[1]) process.env.UPSTASH_REDIS_REST_URL = saved[1];
});

test("wrong HTTP methods get 405", async () => {
  assert.equal((await call(share, { method: "GET" })).statusCode, 405);
  assert.equal((await call(brief, { method: "POST" })).statusCode, 405);
});
