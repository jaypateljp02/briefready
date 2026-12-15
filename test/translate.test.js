// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { questionsInLanguage, acceptTranslation, quotedWords, localQuestion, dropAddedQuotes } from "../src/core/questionLang.js";
import { buildReview } from "../src/core/verifier.js";
import translate, { buildTranslatePrompt } from "../api/translate.js";

const QS = [
  { question: "What exact date do you need this delivered or live by?", field: "deadline", source: "template" },
  { question: "When you say \"jaldi\", what exact date do you need it by?", field: "deadline", source: "vague", term: "jaldi" },
  { question: "Earlier you wrote \"no online ordering\", but later \"we need online ordering\". Which one is right?", field: "features", source: "contradiction", before: "no online ordering", after: "we need online ordering" },
  { question: "Should the \"Menu\" page show prices?", field: "pages", source: "ai" },
];

test("questions remember where they came from", () => {
  const r = buildReview("Need a website quickly", { items: [{ field: "deliverable", text: "Website", label: "Confirmed", quote: "Need a website" }], questions: [{ priority: 1, field: "budget", question: "What is your budget?" }] });
  const by = Object.fromEntries(r.questions.map((q) => [q.field, q]));
  assert.equal(by.budget.source, "ai");
  assert.equal(by.deadline.source, "vague");
  assert.equal(by.deadline.term, "quickly");
  assert.equal(by.pages.source, "template");
});

test("template, vague and contradiction questions use the hand-written translations", () => {
  assert.equal(localQuestion(QS[0], "hi"), "आपको यह किस तारीख तक तैयार या लाइव चाहिए?");
  assert.equal(localQuestion(QS[1], "mr"), "\"jaldi\" म्हणजे नक्की कोणत्या तारखेपर्यंत?");
  assert.match(localQuestion(QS[2], "hi"), /"no online ordering".*"we need online ordering"/);
  assert.equal(localQuestion(QS[3], "hi"), null, "AI questions need translation");
});

test("English: questions are unchanged and no translation is requested", async () => {
  let called = false;
  const out = await questionsInLanguage(QS, "en", async () => { called = true; return []; });
  assert.equal(called, false);
  assert.deepEqual(out.map((q) => q.via), ["original", "original", "original", "original"]);
});

test("only AI questions are sent for translation, in one call", async () => {
  const calls = [];
  const out = await questionsInLanguage(QS, "hi", async (texts, lang) => {
    calls.push({ texts, lang });
    return ["क्या \"Menu\" पेज पर दाम दिखने चाहिए?"];
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], { texts: [QS[3].question], lang: "hi" });
  assert.deepEqual(out.map((q) => q.via), ["template", "template", "template", "ai"]);
  assert.equal(out[3].text, "क्या \"Menu\" पेज पर दाम दिखने चाहिए?");
});

test("a translation that changes the client's quoted words is rejected", async () => {
  assert.deepEqual(quotedWords("When you say \"jaldi\" or “simple sa”?"), ["jaldi", "simple sa"]);
  assert.equal(acceptTranslation("Should the \"Menu\" page show prices?", "क्या \"मेनू\" पेज पर दाम दिखने चाहिए?"), false);
  assert.equal(acceptTranslation("Is it ok?", "Is it ok?"), false, "not translated");
  assert.equal(acceptTranslation("Is it ok?", ""), false);
  const out = await questionsInLanguage(QS, "mr", async () => ["\"मेनू\" पेजवर किंमती दाखवायच्या का?"]);
  assert.equal(out[3].via, "fallback");
  assert.equal(out[3].text, "तुम्हाला कोणती पेजेस किंवा स्क्रीन हव्या आहेत?", "the template question for the field");
});

test("if the translation call fails, template questions are used", async () => {
  const out = await questionsInLanguage(QS, "hi", async () => { throw new Error("502"); });
  assert.equal(out[3].via, "fallback");
  assert.ok(out.every((q) => /[ऀ-ॿ]/.test(q.text)));
});

// ---- the API route, with Gemini replaced by a stand-in ----
function geminiReturns(obj) {
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }) });
}
async function call(body) {
  const req = { method: "POST", body, headers: {} };
  const res = { statusCode: 200, headers: {}, body: null, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.statusCode = c; return this; }, json(d) { this.body = d; return this; } };
  await translate(req, res);
  return res;
}

test("/api/translate returns translations in order", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  geminiReturns({ translations: ["पहला?", "दूसरा?"] });
  const res = await call({ lang: "hi", texts: ["First?", "Second?"] });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.texts, ["पहला?", "दूसरा?"]);
});

test("/api/translate: wrong count from the AI or no AI -> 502 (browser uses templates)", async () => {
  process.env.GEMINI_API_KEY = "test-key";
  geminiReturns({ translations: ["only one"] });
  assert.equal((await call({ lang: "mr", texts: ["a?", "b?"] })).statusCode, 502);
  delete process.env.GEMINI_API_KEY;
  assert.equal((await call({ lang: "mr", texts: ["a?"] })).statusCode, 502);
});

test("/api/translate input checks", async () => {
  assert.equal((await call({ lang: "fr", texts: ["a?"] })).statusCode, 400);
  assert.equal((await call({ lang: "hi", texts: [] })).statusCode, 400);
  assert.equal((await call({ lang: "hi", texts: ["x".repeat(301)] })).statusCode, 400);
  assert.equal((await call({ lang: "hi", texts: Array(13).fill("a?") })).statusCode, 400);
});

test("the translate prompt keeps quotes and treats questions as data", () => {
  const p = buildTranslatePrompt(["When you say \"jaldi\"?"], "mr");
  assert.match(p, /Marathi/);
  assert.match(p, /inside double quotes/);
  assert.match(p, /<<<QUESTIONS_START>>>\n1\. When you say "jaldi"\?\n<<<QUESTIONS_END>>>/);
});

test("quotes the AI added are removed, the client's own quotes stay (seen live)", async () => {
  assert.equal(dropAddedQuotes("What is your budget for this project?", "इस प्रोजेक्ट के लिए आपका \"budget\" क्या है?"), "इस प्रोजेक्ट के लिए आपका budget क्या है?");
  assert.equal(dropAddedQuotes("Should the \"मेनू\" page show prices?", "क्या \"मेनू\" पेज पर \"दाम\" दिखने चाहिए?"), "क्या \"मेनू\" पेज पर दाम दिखने चाहिए?");
  const out = await questionsInLanguage([{ question: "Would you like the online ordering feature?", field: "features", source: "ai" }], "mr",
    async () => ["तुम्हाला \"ऑनलाइन ऑर्डरिंग\" फीचर सुरू करायचे आहे का?"]);
  assert.equal(out[0].via, "ai");
  assert.equal(out[0].text, "तुम्हाला ऑनलाइन ऑर्डरिंग फीचर सुरू करायचे आहे का?");
});

test("the translate prompt asks for no extra quotes and uses the right everyday words", () => {
  assert.match(buildTranslatePrompt(["a?"], "hi"), /Do NOT add quotation marks/);
  assert.match(buildTranslatePrompt(["a?"], "mr"), /बजेट/);
  assert.doesNotMatch(buildTranslatePrompt(["a?"], "mr"), /"बजट"/);
});
