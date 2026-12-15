// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectLanguage } from "../src/core/language.js";
import { buildReview } from "../src/core/verifier.js";
import { buildPrompt, buildThreadPrompt } from "../src/core/prompt.js";

test("English", () => {
  assert.equal(detectLanguage("Need a modern website for my bakery quickly."), "en");
  assert.equal(detectLanguage(""), "en");
  assert.equal(detectLanguage("₹15,000 by 20/01"), "en");
});

test("Hindi", () => {
  assert.equal(detectLanguage("हमें बेकरी के लिए वेबसाइट चाहिए। बजट ₹१५,००० है।"), "hi");
  assert.equal(detectLanguage("मुझे जल्दी एक वेबसाइट चाहिए"), "hi");
});

test("Marathi", () => {
  assert.equal(detectLanguage("आम्हाला बेकरीसाठी वेबसाइट पाहिजे. मेनू आणि संपर्क पेज हवं आहे."), "mr");
  assert.equal(detectLanguage("मला लवकर वेबसाइट पाहिजे आहे"), "mr");
});

test("Hinglish: Hindi in Roman letters, or mixed scripts", () => {
  assert.equal(detectLanguage("Bhai mujhe ek website chahiye jaldi, budget thoda kam hai"), "hinglish");
  assert.equal(detectLanguage("Website chahiye bakery ke liye"), "hinglish");
  assert.equal(detectLanguage("Need a website, बेकरी के लिए, budget 15k hai"), "hinglish");
});

test("one stray word does not change an English request", () => {
  assert.equal(detectLanguage("Please build the site, ji."), "en");
  assert.equal(detectLanguage("Our bakery is called Chai Wala Cafe"), "en");
});

test("the review reports the detected language", () => {
  assert.equal(buildReview("Website chahiye jaldi, budget kam hai", null).language, "hinglish");
  assert.equal(buildReview("Need a website", null).language, "en");
});

test("prompts tell the AI to keep quotes in the original script", () => {
  for (const p of [buildPrompt("x"), buildThreadPrompt([{ index: 1, author: "A", time: null, text: "x" }])]) {
    assert.match(p, /Hindi, Marathi, Hinglish or English/);
    assert.match(p, /original script/);
  }
});

test("Marathi questions with का are not mistaken for Hindi", () => {
  assert.equal(detectLanguage("तुम्ही वेबसाइट लवकर बनवू शकाल का? आम्हाला मेनू पाहिजे."), "mr");
  assert.equal(detectLanguage("मला वेबसाइट बनवून देऊ शकाल का?"), "mr", "was a 1-1 tie (मला vs का) -> Hindi before");
  assert.equal(detectLanguage("मुझे बेकरी का वेबसाइट चाहिए, और मेनू पेज भी।"), "hi", "Hindi still detected without का");
});
