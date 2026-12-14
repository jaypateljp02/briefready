// Run with: node --test
// Tests the client-link routes end to end against an in-memory fake of Redis.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { setRedisForTests, TTL_SECONDS } from "../api/_lib/store.js";
import share from "../api/share.js";
import brief from "../api/brief.js";
import answer from "../api/answer.js";
import close from "../api/close.js";

// Just enough of Redis for these routes; remembers the expiry set on each key.
class FakeRedis {
  constructor() {
    this.data = new Map();
    this.expiry = new Map();
  }
  async get(k) { return this.data.get(k) ?? null; }
  async set(k, v, opts = {}) {
    this.data.set(k, v);
    if (opts.exat) this.expiry.set(k, opts.exat);
    return "OK";
  }
  async hgetall(k) {
    const h = this.data.get(k);
    return h ? { ...h } : null;
  }
  async incr(k) {
    const n = (this.data.get(k) || 0) + 1;
    this.data.set(k, n);
    return n;
  }
  async expire(k, s) { this.expiry.set(k, Math.floor(Date.now() / 1000) + s); }
  multi() {
    const ops = [];
    const chain = {
      hset: (k, obj) => { ops.push(() => this.data.set(k, { ...this.data.get(k), ...obj })); return chain; },
      expireat: (k, at) => { ops.push(() => this.expiry.set(k, at)); return chain; },
      exec: async () => ops.map((op) => op()),
    };
    return chain;
  }
}

let db;
beforeEach(() => {
  db = new FakeRedis();
  setRedisForTests(db);
});

let ipCounter = 0;
async function call(handler, { method = "GET", query = {}, body, ip } = {}) {
  const req = { method, query, body, headers: { host: "briefready.test", "x-forwarded-for": ip || `10.0.0.${++ipCounter % 250}` } };
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(d) { this.body = d; return this; },
  };
  await handler(req, res);
  return res;
}

const QUESTIONS = [
  { field: "deadline", question: "What exact date do you need it by?" },
  { field: "budget", question: "What budget range do you have in mind?" },
];

async function createLink() {
  const res = await call(share, { method: "POST", body: { title: "Bakery website", language: "en", questions: QUESTIONS } });
  assert.equal(res.statusCode, 201);
  return res.body;
}

test("share creates a link with an unguessable id and a one-time owner token", async () => {
  const { id, ownerToken, clientUrl } = await createLink();
  assert.match(id, /^[A-Za-z0-9_-]{16}$/);
  assert.ok(ownerToken.length >= 24);
  assert.equal(clientUrl, `https://briefready.test/?c=${id}`);
  const stored = JSON.parse(db.data.get(`brief:${id}`));
  assert.equal(stored.ownerToken, undefined, "token itself is never stored");
  assert.notEqual(stored.ownerTokenHash, ownerToken);
  assert.deepEqual(stored.questions.map((q) => q.qid), ["q1", "q2"]);
});

test("share rejects empty or bad input", async () => {
  assert.equal((await call(share, { method: "POST", body: { questions: [] } })).statusCode, 400);
  assert.equal((await call(share, { method: "POST", body: "not json" })).statusCode, 400);
  assert.equal((await call(share, { method: "GET" })).statusCode, 405);
  const many = Array.from({ length: 13 }, () => ({ field: "other", question: "Q?" }));
  assert.equal((await call(share, { method: "POST", body: { questions: many } })).statusCode, 400);
});

test("client view shows questions but no owner data", async () => {
  const { id } = await createLink();
  const res = await call(brief, { query: { id } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.title, "Bakery website");
  assert.equal(res.body.questions.length, 2);
  assert.equal(res.body.ownerTokenHash, undefined);
  assert.equal(res.body.owner, false);
  assert.equal(res.headers["Cache-Control"], "no-store");
});

test("unknown or malformed id gives a friendly 'expired' answer", async () => {
  assert.equal((await call(brief, { query: { id: "AAAAAAAAAAAAAAAA" } })).body.error, "expired");
  assert.equal((await call(brief, { query: { id: "../../etc" } })).statusCode, 404);
});

test("answers go through the verifier: ASAP stays Unclear, a date becomes Confirmed", async () => {
  const { id } = await createLink();
  const vague = await call(answer, { method: "POST", body: { id, qid: "q1", text: "ASAP" } });
  assert.equal(vague.statusCode, 200);
  assert.equal(vague.body.status, "Unclear");
  assert.match(vague.body.reason, /ASAP/);

  const clear = await call(answer, { method: "POST", body: { id, qid: "q1", text: "20 January" } });
  assert.equal(clear.body.status, "Confirmed");

  const view = await call(brief, { query: { id } });
  assert.equal(view.body.answers.q1.text, "20 January", "a newer answer replaces the older one");
  assert.equal(view.body.answers.q1.status, "Confirmed");
});

test("answer input limits", async () => {
  const { id } = await createLink();
  assert.equal((await call(answer, { method: "POST", body: { id, qid: "q1", text: "x".repeat(501) } })).statusCode, 413);
  assert.equal((await call(answer, { method: "POST", body: { id, qid: "q9", text: "hi" } })).statusCode, 400);
  assert.equal((await call(answer, { method: "POST", body: { id, qid: "q1" } })).statusCode, 400);
});

test("the owner token is required to read as owner or to close", async () => {
  const { id, ownerToken } = await createLink();
  assert.equal((await call(brief, { query: { id, token: "wrong-token" } })).statusCode, 403);
  assert.equal((await call(brief, { query: { id, token: "" } })).statusCode, 403);
  const owner = await call(brief, { query: { id, token: ownerToken } });
  assert.equal(owner.statusCode, 200);
  assert.equal(owner.body.owner, true);

  assert.equal((await call(close, { method: "POST", body: { id, token: "wrong" } })).statusCode, 403);
  assert.equal((await call(close, { method: "POST", body: { id, token: ownerToken } })).statusCode, 200);
});

test("a closed link refuses new answers but keeps old ones", async () => {
  const { id, ownerToken } = await createLink();
  await call(answer, { method: "POST", body: { id, qid: "q2", text: "₹20,000" } });
  await call(close, { method: "POST", body: { id, token: ownerToken } });
  const late = await call(answer, { method: "POST", body: { id, qid: "q1", text: "20 January" } });
  assert.equal(late.statusCode, 409);
  const view = await call(brief, { query: { id, token: ownerToken } });
  assert.equal(view.body.closed, true);
  assert.equal(view.body.answers.q2.status, "Confirmed");
  assert.equal(view.body.answers.q1, undefined);
});

test("both keys expire at the same moment, 7 days after creation", async () => {
  const before = Math.floor(Date.now() / 1000);
  const { id, ownerToken } = await createLink();
  await call(answer, { method: "POST", body: { id, qid: "q1", text: "20 January" } });
  await call(close, { method: "POST", body: { id, token: ownerToken } });
  const a = db.expiry.get(`brief:${id}`);
  const b = db.expiry.get(`brief:${id}:answers`);
  assert.equal(a, b);
  assert.ok(a >= before + TTL_SECONDS && a <= before + TTL_SECONDS + 2);
});

test("rate limit blocks a visitor after 30 writes in a minute", async () => {
  const { id } = await createLink();
  let last;
  for (let i = 0; i < 31; i++) last = await call(answer, { method: "POST", ip: "9.9.9.9", body: { id, qid: "q1", text: "20 January" } });
  assert.equal(last.statusCode, 429);
  const keys = [...db.data.keys()].filter((k) => k.startsWith("rl:"));
  assert.ok(keys.every((k) => !k.includes("9.9.9.9")), "raw IPs are never stored");
});

test("routes say clearly when the database is not connected", async () => {
  setRedisForTests(null);
  const saved = { ...process.env };
  delete process.env.KV_REST_API_URL; delete process.env.UPSTASH_REDIS_REST_URL;
  try {
    const res = await call(share, { method: "POST", body: { questions: QUESTIONS } });
    assert.equal(res.statusCode, 503);
  } finally {
    Object.assign(process.env, saved);
  }
});
