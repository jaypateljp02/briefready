// Storage for shared briefs (client answer links), in Upstash Redis.
// Files in api/_lib are helpers, not routes (Vercel skips folders starting with "_").
//
// Two keys per shared brief, both deleted automatically after 7 days:
//   brief:<id>          -> { id, createdAt, expiresAt, title, language, ownerTokenHash, questions, closed }
//   brief:<id>:answers  -> Redis hash, one entry per question: qid -> { text, status, code, term, reason, answeredAt }
// Answers live in a hash so two answers saved at the same moment cannot overwrite each other.

import { Redis } from "@upstash/redis";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

export const TTL_SECONDS = 7 * 24 * 60 * 60; // 604800

let client = null;

// Tests pass in a fake Redis; in production the client is built from Vercel's env vars.
export function setRedisForTests(fake) {
  client = fake;
}

// Returns a Redis client, or null if the database is not configured.
// Supports both names Vercel may use for the Upstash variables.
export function getRedis() {
  if (client) return client;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  client = new Redis({ url, token });
  return client;
}

const briefKey = (id) => `brief:${id}`;
const answersKey = (id) => `brief:${id}:answers`;

// 12 random bytes -> 16 URL-safe characters. Unguessable (96 bits).
export const newId = () => randomBytes(12).toString("base64url");
// 24 random bytes -> 32 URL-safe characters. Given to the freelancer once, stored only as a hash.
export const newToken = () => randomBytes(24).toString("base64url");
export const hashToken = (token) => createHash("sha256").update(String(token)).digest("hex");

// Rejects anything that is not a well-formed id before touching the database.
export const isValidId = (id) => typeof id === "string" && /^[A-Za-z0-9_-]{16}$/.test(id);

// Constant-time comparison, so response timing cannot leak how much of a token matched.
export function isOwner(record, token) {
  if (!record || typeof token !== "string" || !token) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(String(record.ownerTokenHash || ""), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createBrief(redis, { title, language, questions }) {
  const id = newId();
  const ownerToken = newToken();
  const now = Date.now();
  const expiresAt = now + TTL_SECONDS * 1000;
  const record = {
    id,
    createdAt: now,
    expiresAt,
    title,
    language,
    ownerTokenHash: hashToken(ownerToken),
    questions,
    closed: false,
  };
  // EXAT: both keys expire at the same exact moment, 7 days after sharing.
  await redis.set(briefKey(id), record, { exat: Math.floor(expiresAt / 1000) });
  return { id, ownerToken, expiresAt };
}

export async function getBrief(redis, id) {
  if (!isValidId(id)) return null;
  const record = await redis.get(briefKey(id));
  return record && typeof record === "object" ? record : null;
}

export async function getAnswers(redis, id) {
  return (await redis.hgetall(answersKey(id))) || {};
}

export async function saveAnswer(redis, record, qid, answer) {
  await redis.hset(answersKey(record.id), { [qid]: answer });
  await redis.expireat(answersKey(record.id), Math.floor(record.expiresAt / 1000));
}

export async function closeBrief(redis, record) {
  await redis.set(briefKey(record.id), { ...record, closed: true }, { exat: Math.floor(record.expiresAt / 1000) });
}

// What the client page and the freelancer's poll see. Never includes the token hash.
export function publicView(record, answers) {
  return {
    id: record.id,
    title: record.title,
    language: record.language,
    questions: record.questions,
    answers,
    closed: !!record.closed,
    expiresAt: record.expiresAt,
  };
}
