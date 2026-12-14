// Storage for shared briefs (Upstash Redis). Files in api/_lib are helpers, not routes.
//
// Two keys per shared brief, both deleted automatically 7 days after it was created:
//   brief:<id>          -> JSON record: title, language, questions, owner token hash, closed flag
//   brief:<id>:answers  -> Redis hash: qid -> JSON answer (separate so two answers saved
//                          at the same moment can never overwrite each other)
//
// The freelancer's owner token is never stored, only its SHA-256 hash.

import crypto from "node:crypto";
import { Redis } from "@upstash/redis";

export const TTL_SECONDS = 7 * 24 * 60 * 60; // 604800
export const ID_PATTERN = /^[A-Za-z0-9_-]{16}$/;

let redis = null;
let testRedis = null;

// Supports both names Vercel may give the variables (KV_* or UPSTASH_REDIS_*).
export function getRedis() {
  if (testRedis) return testRedis;
  if (redis) return redis;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  redis = new Redis({ url, token });
  return redis;
}

// Tests swap in an in-memory fake.
export function setRedisForTests(fake) {
  testRedis = fake;
}

export const newId = () => crypto.randomBytes(12).toString("base64url"); // 16 URL-safe chars
export const newToken = () => crypto.randomBytes(24).toString("base64url"); // 32 chars
export const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

// Constant-time comparison, so response timing does not leak how much of a token was right.
export function tokenMatches(token, storedHash) {
  if (typeof token !== "string" || !token || typeof storedHash !== "string") return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const briefKey = (id) => `brief:${id}`;
const answersKey = (id) => `brief:${id}:answers`;

// The Upstash client turns JSON strings back into objects by itself; accept both.
const parse = (v) => (typeof v === "string" ? JSON.parse(v) : v);

export async function createBrief(db, record) {
  // EXAT = absolute expiry time, so every key of this brief dies at the same moment.
  await db.set(briefKey(record.id), JSON.stringify(record), { exat: record.expiresAt });
}

export async function getBrief(db, id) {
  const v = await db.get(briefKey(id));
  return v ? parse(v) : null;
}

export async function saveBrief(db, record) {
  await db.set(briefKey(record.id), JSON.stringify(record), { exat: record.expiresAt });
}

export async function getAnswers(db, id) {
  const all = (await db.hgetall(answersKey(id))) || {};
  const out = {};
  for (const [qid, v] of Object.entries(all)) out[qid] = parse(v);
  return out;
}

export async function saveAnswer(db, record, qid, answer) {
  // Write the answer and (re)set the expiry in one transaction, so the answers
  // key can never be left without an expiry.
  await db
    .multi()
    .hset(answersKey(record.id), { [qid]: JSON.stringify(answer) })
    .expireat(answersKey(record.id), record.expiresAt)
    .exec();
}
