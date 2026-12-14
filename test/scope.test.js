// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReview, toMarkdown } from "../src/core/verifier.js";
import { parseThread } from "../src/core/thread.js";
import { amountOf, summarizeChanges } from "../src/core/scope.js";

const THREAD = `12/12/26, 10:15 pm - Priya: Hi! Need a website for my bakery. Budget ₹10,000. Deadline 10 January.
12/12/26, 10:16 pm - Priya: Pages: Home, Menu, Contact
12/12/26, 10:20 pm - Jay: Sure, noted.
13/12/26, 9:02 am - Priya: Can we also add a Gallery page? Budget can go to ₹15,000.
14/12/26, 8:00 pm - Priya: Deadline is now 20 January. And no online payments needed.
15/12/26, 9:00 am - Priya: Actually we do need online payments.`;
const MESSAGES = parseThread(THREAD);

const AI = {
  items: [
    { field: "deliverable", text: "Bakery website", label: "Confirmed", quote: "website for my bakery", message: 1 },
    { field: "budget", text: "₹10,000", label: "Confirmed", quote: "Budget ₹10,000", message: 1 },
    { field: "deadline", text: "10 January", label: "Confirmed", quote: "Deadline 10 January", message: 1 },
    { field: "pages", text: "Home, Menu, Contact pages", label: "Confirmed", quote: "Home, Menu, Contact", message: 2 },
    { field: "pages", text: "Gallery page", label: "Confirmed", quote: "add a Gallery page", message: 4 },
    { field: "budget", text: "₹15,000", label: "Confirmed", quote: "Budget can go to ₹15,000", message: 4 },
    { field: "deadline", text: "20 January", label: "Confirmed", quote: "Deadline is now 20 January", message: 5 },
    { field: "features", text: "No online payments", label: "Confirmed", quote: "no online payments needed", message: 5 },
    { field: "features", text: "Online payments", label: "Confirmed", quote: "we do need online payments", message: 6,
      relation: "contradicts", relatesTo: 5, relatesQuote: "no online payments needed" },
  ],
  questions: [],
};

const review = buildReview(THREAD, AI, { messages: MESSAGES });
const byType = (t) => review.changes.filter((c) => c.type === t);

test("each verified item knows its message", () => {
  const gallery = review.items.find((i) => i.text === "Gallery page");
  assert.equal(gallery.label, "Confirmed");
  assert.equal(gallery.message, 4);
});

test("a quote that exists only in another message is not Confirmed", () => {
  const wrong = buildReview(THREAD, { items: [{ field: "budget", text: "₹15,000", label: "Confirmed", quote: "Budget can go to ₹15,000", message: 1 }], questions: [] }, { messages: MESSAGES });
  const it = wrong.items.find((i) => i.text === "₹15,000");
  assert.equal(it.label, "Unclear");
  assert.match(it.note, /message 1/);
});

test("budget and deadline changes are detected by code with message numbers", () => {
  const budget = byType("changed").find((c) => c.field === "budget");
  assert.deepEqual([budget.from, budget.fromMessage, budget.to, budget.message], ["₹10,000", 1, "₹15,000", 4]);
  const deadline = byType("changed").find((c) => c.field === "deadline");
  assert.deepEqual([deadline.fromMessage, deadline.message], [1, 5]);
});

test("the brief uses the latest value and keeps the history", () => {
  const budget = review.fields.find((f) => f.id === "budget");
  assert.equal(budget.value, "₹15,000");
  assert.deepEqual(budget.history, [{ text: "₹10,000", message: 1, replaced: true }, { text: "₹15,000", message: 4 }]);
  assert.equal(review.items.find((i) => i.text === "₹10,000").superseded, true);
});

test("a page that first appears later is 'Added later'", () => {
  const added = byType("added").map((c) => [c.field, c.to, c.message]);
  assert.deepEqual(added.find((a) => a[0] === "pages"), ["pages", "Gallery page", 4]);
  // Message 2 is Priya's second message before anyone replied: part of the starting point.
  assert.ok(!added.some((a) => a[2] === 2));
});

test("the client's opening burst ends when someone else replies", () => {
  const t = "12/12/26, 10:00 pm - Priya: Bakery website please\n12/12/26, 10:01 pm - Jay: Sure\n12/12/26, 10:05 pm - Priya: Also a Menu page";
  const ai = { items: [
    { field: "deliverable", text: "Bakery website", label: "Confirmed", quote: "Bakery website", message: 1 },
    { field: "pages", text: "Menu page", label: "Confirmed", quote: "a Menu page", message: 3 },
  ], questions: [] };
  const r = buildReview(t, ai, { messages: parseThread(t) });
  assert.deepEqual(r.changes.map((c) => [c.type, c.message]), [["added", 3]]);
});

test("a contradiction is kept only when code finds both quotes", () => {
  const [c] = byType("contradiction");
  assert.deepEqual([c.message, c.otherMessage, c.otherQuote], [6, 5, "no online payments needed"]);
  assert.match(review.questions[0].question, /no online payments needed.*we do need online payments/);
  assert.equal(review.fields.find((f) => f.id === "features").value, "Online payments", "the later message wins");
  assert.equal(review.changes.filter((x) => x.message === 6).length, 1, "not also counted as 'added'");

  const fake = structuredClone(AI);
  fake.items[8].relatesQuote = "payments are banned";
  const r2 = buildReview(THREAD, fake, { messages: MESSAGES });
  assert.equal(r2.changes.filter((x) => x.type === "contradiction").length, 0);
});

test("the starting point is the first message with a requirement", () => {
  const t = "12/12/26, 10:00 pm - Jay: Hi, how can I help?\n12/12/26, 10:05 pm - Priya: Website for my bakery, budget ₹10,000";
  const r = buildReview(t, { items: [{ field: "budget", text: "₹10,000", label: "Confirmed", quote: "budget ₹10,000", message: 2 }], questions: [] }, { messages: parseThread(t) });
  assert.equal(r.changes.length, 0);
});

test("changes point at their item for click-to-source", () => {
  for (const c of review.changes) assert.equal(review.items[c.itemIdx].message, c.message);
  assert.ok(!review.items.some((i) => "_ai" in i), "AI-only data is removed");
});

test("summary line and amounts", () => {
  assert.equal(amountOf("₹15,000"), 15000);
  assert.equal(amountOf("15k"), 15000);
  assert.equal(amountOf("1.5 lakh"), 150000);
  assert.equal(amountOf("no amount"), null);
  assert.match(review.changeSummary, /^\d+ changes after the first message: /);
  assert.match(review.changeSummary, /budget raised/);
  assert.match(review.changeSummary, /deadline moved/);
  assert.match(review.changeSummary, /1 page added/);
  assert.match(review.changeSummary, /1 contradiction/);
  assert.equal(summarizeChanges([]), "");
});

test("markdown has a Scope changes section", () => {
  const md = toMarkdown(review);
  assert.match(md, /## Original conversation/);
  assert.match(md, /## Scope changes/);
  assert.match(md, /Budget changed: "₹10,000" \(M1\) → "₹15,000" \(M4\)/);
  assert.match(md, /Added later \(M4\): Gallery page \[Pages or screens\]/);
});

test("rule-only mode still works for a conversation", () => {
  const r = buildReview(THREAD, null, { messages: MESSAGES });
  assert.ok(r.items.length > 0);
  assert.deepEqual(r.changes, []);
});

test("single messages are unchanged: no conversation fields", () => {
  const r = buildReview("Need a modern bakery website", null);
  assert.equal(r.messages, undefined);
  assert.equal(r.changes, undefined);
});
