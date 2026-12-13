import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyAnswer } from "../src/core/answers.js";
import { t } from "../src/core/i18n.js";

const status = (field, text) => verifyAnswer(field, text).status;

test("non-answers stay Unclear for every field", () => {
  for (const text of ["", "   ", "?", "don't know", "Not sure.", "any", "anything", "idk", "TBD"]) {
    for (const field of ["deadline", "budget", "pages", "features"]) {
      const r = verifyAnswer(field, text);
      assert.equal(r.status, "Unclear", `${field}: "${text}"`);
      assert.equal(r.code, "no_answer");
    }
  }
});

test("deadline: vague words stay Unclear and the reason names the word", () => {
  for (const text of ["ASAP", "soon", "as soon as possible", "quickly please", "urgent"]) {
    assert.equal(status("deadline", text), "Unclear", text);
  }
  const r = verifyAnswer("deadline", "ASAP");
  assert.equal(r.code, "need_date");
  assert.equal(r.term, "ASAP");
  assert.match(r.reason, /"ASAP"/);
  assert.match(r.reason, /exact date/);
});

test("deadline: dates and time frames are Confirmed", () => {
  for (const text of ["20 January", "Jan 20", "20/01/2027", "2027-01-20", "by Friday 18 Dec", "in 3 weeks", "within two months", "end of March", "by 5th May"]) {
    assert.equal(status("deadline", text), "Confirmed", text);
  }
});

test("deadline: 'may' as a verb is not a month", () => {
  assert.equal(status("deadline", "it may take some time"), "Unclear");
});

test("deadline: a vague word plus a real date is Confirmed", () => {
  assert.equal(status("deadline", "ASAP, latest 20 January"), "Confirmed");
});

test("budget: vague wording stays Unclear", () => {
  for (const text of ["tight", "cheap", "budget is tight", "affordable please", "low budget"]) {
    assert.equal(status("budget", text), "Unclear", text);
  }
  assert.equal(verifyAnswer("budget", "cheap").code, "need_amount");
});

test("budget: amounts are Confirmed", () => {
  for (const text of ["₹40,000", "Rs 30000", "$500", "40k", "2 lakh", "30-40k", "fifty thousand", "around 25000", "15000 rupees"]) {
    assert.equal(status("budget", text), "Confirmed", text);
  }
});

test("pages: names or counts are Confirmed, vague answers are not", () => {
  for (const text of ["Home, Menu, Contact", "5 pages", "just a single page", "landing page", "about us and gallery"]) {
    assert.equal(status("pages", text), "Confirmed", text);
  }
  for (const text of ["a few pages", "some pages", "home"]) {
    assert.equal(status("pages", text), "Unclear", text);
  }
});

test("design: a reference link is Confirmed even with a vague word", () => {
  assert.equal(status("design", "modern, like apple.com"), "Confirmed");
  assert.equal(verifyAnswer("design", "https://example.in").code, "ok_link");
  assert.equal(status("design", "modern and clean"), "Unclear");
});

test("other fields need 3 meaningful words and no vague wording", () => {
  assert.equal(status("features", "Online ordering, table booking, WhatsApp contact button"), "Confirmed");
  assert.equal(status("content", "We will send photos and text"), "Confirmed");
  assert.equal(status("features", "contact form"), "Unclear");
  const r = verifyAnswer("features", "simple and user friendly booking flow");
  assert.equal(r.status, "Unclear");
  assert.equal(r.term, "simple");
});

test("Confirmed answers return a positive reason, Unclear ones a hint", () => {
  assert.equal(verifyAnswer("budget", "₹40,000").reason, "Has a specific amount.");
  assert.equal(verifyAnswer("features", "form").reason, "Could you add a little more detail?");
});

test("i18n: placeholders are filled and unknown languages fall back to English", () => {
  assert.equal(t("en", "progress", { answered: 2, total: 5 }), "2 of 5 answered");
  assert.equal(t("xx", "save"), "Save");
  assert.equal(t("en", "no_such_key"), "no_such_key");
});
