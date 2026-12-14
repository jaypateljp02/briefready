// Run with: node --test
// Quote matching and highlighting for Hindi / Marathi (Devanagari script).
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeWithMap, locateQuote, findVagueTerms, buildReview, toAsciiDigits } from "../src/core/verifier.js";
import { verifyAnswer } from "../src/core/answers.js";
import { amountOf } from "../src/core/scope.js";

const HINDI = "हमें बेकरी के लिए वेबसाइट चाहिए। बजट ₹१५,००० है।";
const MARATHI = "आम्हाला बेकरीसाठी वेबसाइट पाहिजे. मेनू आणि संपर्क पेज हवं आहे॥";

test("vowel signs (matras) stay inside words", () => {
  assert.equal(normalizeWithMap("हमें वेबसाइट").norm, "हमें वेबसाइट");
  // Without \p{M} these two different words used to become the same "द न".
  assert.equal(locateQuote("आज दान दिया", "दिन"), null);
  assert.equal(locateQuote("आज दिन अच्छा है", "दान"), null);
});

test("a Hindi quote is found with exact highlight positions", () => {
  const span = locateQuote(HINDI, "बेकरी के लिए वेबसाइट चाहिए");
  assert.ok(span);
  assert.equal(HINDI.slice(span.start, span.end), "बेकरी के लिए वेबसाइट चाहिए");
});

test("a Marathi quote is found, danda and double danda are punctuation", () => {
  const span = locateQuote(MARATHI, "मेनू आणि संपर्क पेज हवं आहे");
  assert.equal(MARATHI.slice(span.start, span.end), "मेनू आणि संपर्क पेज हवं आहे");
  assert.equal(normalizeWithMap("चाहिए। बजट॥ ठीक").norm, "चाहिए बजट ठीक");
  assert.ok(locateQuote(HINDI, "वेबसाइट चाहिए बजट"), "। between words is ignored like a full stop");
});

test("mixed Roman + Devanagari text (Hinglish)", () => {
  const mixed = "Bhai mujhe ek website chahiye, बेकरी के लिए, budget 15k hai.";
  const span = locateQuote(mixed, "website chahiye, बेकरी के लिए");
  assert.equal(mixed.slice(span.start, span.end), "website chahiye, बेकरी के लिए");
});

test("Devanagari digits match Western digits", () => {
  assert.equal(toAsciiDigits("₹१५,००० २०/०१/२०२७"), "₹15,000 20/01/2027");
  const span = locateQuote(HINDI, "₹15,000");
  assert.equal(HINDI.slice(span.start, span.end), "₹१५,०००", "highlight points at the original digits");
  assert.equal(amountOf("₹१५,०००"), 15000);
  assert.equal(verifyAnswer("budget", "₹१५,०००").status, "Confirmed");
  assert.equal(verifyAnswer("deadline", "२०/०१/२०२७").status, "Confirmed");
});

test("vague words are not matched inside a longer Devanagari word", () => {
  // A vowel sign right after the match means it is part of a bigger word.
  assert.deepEqual(findVagueTerms("simple सा").map((t) => t.term), ["simple"]);
  assert.deepEqual(findVagueTerms("simpleा").map((t) => t.term), []);
});

test("a confirmed budget quote in Devanagari digits stays Confirmed", () => {
  const ai = { items: [{ field: "budget", text: "₹15,000", label: "Confirmed", quote: "बजट ₹१५,००० है" }], questions: [] };
  const r = buildReview(HINDI, ai);
  const it = r.items.find((i) => i.field === "budget");
  assert.equal(it.label, "Confirmed");
  assert.equal(it.quote, "बजट ₹१५,००० है");
});
