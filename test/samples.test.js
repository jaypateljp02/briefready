// Run with: node --test
// The samples judges try first ("Try it in 1 minute") must behave as the demo says.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLES, QUICK_TRY } from "../src/core/samples.js";
import { parseThread } from "../src/core/thread.js";
import { detectLanguage } from "../src/core/language.js";
import { buildReview, findVagueTerms } from "../src/core/verifier.js";

const get = (name) => SAMPLES.find((s) => s.name === name);

test("every quick-try button points at a real sample", () => {
  assert.equal(QUICK_TRY.length, 3);
  for (const q of QUICK_TRY) assert.ok(get(q.sample), q.sample);
});

test("Hinglish WhatsApp chat: 6 messages, Hinglish, jaldi and sasta flagged", () => {
  const s = get("Hinglish WhatsApp chat");
  const ms = parseThread(s.text);
  assert.equal(ms.length, 6);
  assert.equal(ms[0].author, "Rohit (Chai Point)");
  assert.equal(detectLanguage(s.text), "hinglish");
  const vague = findVagueTerms(s.text, "hinglish").map((v) => v.text.toLowerCase());
  assert.ok(vague.includes("jaldi") && vague.includes("sasta"), vague.join(","));
});

test("Hinglish WhatsApp chat: gallery added in M5, budget changed in M6", () => {
  const s = get("Hinglish WhatsApp chat");
  const ai = { items: [
    { field: "pages", text: "Home, Menu and Contact pages", label: "Confirmed", quote: "Home, Menu aur Contact page chahiye", message: 2 },
    { field: "budget", text: "₹8,000", label: "Confirmed", quote: "Budget 8000 hai", message: 2 },
    { field: "pages", text: "Gallery page", label: "Confirmed", quote: "Ek Gallery page bhi add kar do", message: 5 },
    { field: "budget", text: "Up to ₹12,000", label: "Confirmed", quote: "Budget 12000 tak kar sakte hain", message: 6, relation: "changes", relatesTo: 2 },
    { field: "deadline", text: "25 December", label: "Confirmed", quote: "25 December tak live chahiye", message: 6 },
  ], questions: [] };
  const r = buildReview(s.text, ai, { messages: parseThread(s.text) });
  const changes = r.changes.map((c) => [c.type, c.field, c.message]);
  assert.ok(changes.some(([t, f, m]) => t === "added" && f === "pages" && m === 5), JSON.stringify(changes));
  assert.ok(changes.some(([t, f, m]) => t === "changed" && f === "budget" && m === 6), JSON.stringify(changes));
});

test("Marathi request: detected as Marathi, लवकर flagged", () => {
  const s = get("Marathi request");
  assert.equal(detectLanguage(s.text), "mr");
  assert.ok(findVagueTerms(s.text, "mr").some((v) => v.text === "लवकर"));
});
