// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyAnswer, MAX_ANSWER_CHARS } from "../src/core/answers.js";
import { t } from "../src/core/i18n.js";

const status = (field, text) => verifyAnswer(field, text).status;

test("empty and non-answers stay Unclear", () => {
  for (const text of ["", "   ", "?", "don't know", "Not sure", "any", "Anything!", null, undefined]) {
    const r = verifyAnswer("deadline", text);
    assert.equal(r.status, "Unclear", `"${text}"`);
    assert.equal(r.code, "no_answer");
  }
});

test("deadline: vague words stay Unclear and the reason names the word", () => {
  const r = verifyAnswer("deadline", "ASAP");
  assert.equal(r.status, "Unclear");
  assert.equal(r.code, "vague");
  assert.match(r.reason, /ASAP/);
  assert.equal(status("deadline", "as soon as possible please"), "Unclear");
  assert.equal(status("deadline", "soon"), "Unclear");
});

test("deadline: a date or a number + time unit is Confirmed", () => {
  for (const text of ["20 January", "20/01/2027", "in 3 weeks", "by Friday 18 Dec", "January 20th", "end of March", "within a month", "ASAP, but 20 January at the latest"]) {
    assert.equal(status("deadline", text), "Confirmed", text);
  }
});

test("deadline: no date and no vague word asks for a date", () => {
  const r = verifyAnswer("deadline", "whenever it is ready");
  assert.equal(r.status, "Unclear");
  assert.equal(r.code, "need_date");
});

test("budget: an amount is Confirmed", () => {
  for (const text of ["₹15,000", "Rs 20000", "$500", "around 50k", "1.5 lakh", "10k-20k", "15000 rupees"]) {
    assert.equal(status("budget", text), "Confirmed", text);
  }
});

test("budget: no amount stays Unclear", () => {
  assert.equal(verifyAnswer("budget", "cheap").code, "vague");
  assert.equal(verifyAnswer("budget", "tight").code, "need_amount");
  assert.equal(status("budget", "not much"), "Unclear");
});

test("pages: named pages or a count is Confirmed", () => {
  assert.equal(status("pages", "Home, Menu, Contact"), "Confirmed");
  assert.equal(status("pages", "5 pages"), "Confirmed");
  assert.equal(status("pages", "just a single page"), "Confirmed");
});

test("pages: vague or unrelated answers stay Unclear", () => {
  assert.equal(verifyAnswer("pages", "some").code, "vague");
  assert.equal(verifyAnswer("pages", "the usual").code, "need_pages");
});

test("other fields: 3+ meaningful words and no vague word is Confirmed", () => {
  assert.equal(status("features", "Contact form, table booking and online menu"), "Confirmed");
  assert.equal(status("content", "Client provides photos and logo"), "Confirmed");
});

test("other fields: too short or vague stays Unclear", () => {
  assert.equal(verifyAnswer("features", "we will").code, "too_short");
  const r = verifyAnswer("design", "modern and clean");
  assert.equal(r.code, "vague");
  assert.match(r.reason, /modern/);
});

test("design: a reference link resolves a vague word", () => {
  assert.equal(status("design", "modern, like stripe.com"), "Confirmed");
  assert.equal(status("design", "https://example.org"), "Confirmed");
});

test("very long answers are cut to the limit before checking", () => {
  const long = "20 January ".padEnd(MAX_ANSWER_CHARS + 200, "x");
  assert.equal(status("deadline", long), "Confirmed");
  const hidden = "x".repeat(MAX_ANSWER_CHARS) + " 20 January";
  assert.equal(status("deadline", hidden), "Unclear");
});

test("i18n: fills variables and falls back to English", () => {
  assert.equal(t("en", "client.title", { title: "Bakery site" }), "Questions about your project: Bakery site");
  assert.equal(t("hi", "client.save"), "Save");
  assert.equal(t("en", "no.such.key"), "no.such.key");
});
