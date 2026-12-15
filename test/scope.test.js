// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReview, toMarkdown } from "../src/core/verifier.js";
import { parseThread } from "../src/core/thread.js";
import { amountOf, summarizeChanges, negates, timeOf, withinMinutes, isRemoval } from "../src/core/scope.js";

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
  fake.items[8].text = "Payments by UPI"; // not a plain "no X" / "X" pair, so only the AI's claim is left
  fake.items[8].relatesQuote = "payments are banned";
  const r2 = buildReview(THREAD, fake, { messages: MESSAGES });
  assert.equal(r2.changes.filter((x) => x.type === "contradiction").length, 0);
});

test("code finds a 'no X' / 'X' contradiction even when the AI misses it", () => {
  const plain = structuredClone(AI);
  delete plain.items[8].relation;
  const r = buildReview(THREAD, plain, { messages: MESSAGES });
  const c = r.changes.find((x) => x.type === "contradiction");
  assert.deepEqual([c.message, c.otherMessage], [6, 5]);
  assert.equal(r.fields.find((f) => f.id === "features").value, "Online payments");
});

test("negation check compares the same requirement only", () => {
  assert.equal(negates("No online ordering", "Need online ordering"), true);
  assert.equal(negates("We don't need a login", "Login needed"), true);
  assert.equal(negates("Online ordering", "Online ordering"), false);
  assert.equal(negates("No login", "Online ordering"), false);
  assert.equal(negates("No", "Yes"), false);
});

test("message times: WhatsApp 12-hour and 24-hour, email dates", () => {
  assert.equal(timeOf("12/12/26, 10:15 pm") - timeOf("12/12/26, 10:00 pm"), 15 * 60000);
  assert.equal(timeOf("12/12/26, 12:05 am"), timeOf("12/12/26, 00:05"));
  assert.equal(timeOf("12/12/26, 12:30 pm"), timeOf("12/12/26, 12:30"));
  assert.ok(!Number.isNaN(timeOf("Monday, 7 December 2026 10:00")));
  assert.equal(withinMinutes("12/12/26, 10:15 pm", "12/12/26, 10:16 pm", 30), true);
  assert.equal(withinMinutes("12/12/26, 10:15 pm", "13/12/26, 9:05 am", 30), false);
  assert.equal(withinMinutes(null, "12/12/26, 10:16 pm", 30), false);
});

test("emails from the same person days apart are separate: later ones are 'Added later'", async () => {
  const { SAMPLES } = await import("../src/core/samples.js");
  const text = SAMPLES.find((s) => s.name === "Internship email thread").text;
  const ai = { items: [
    { field: "features", text: "Login page", label: "Confirmed", quote: "a login page", message: 1 },
    { field: "features", text: "CSV export", label: "Confirmed", quote: "export the attendance as a CSV file", message: 2 },
    { field: "features", text: "Leave request form", label: "Confirmed", quote: "add a leave request form", message: 3 },
  ], questions: [] };
  const r = buildReview(text, ai, { messages: parseThread(text) });
  assert.deepEqual(r.changes.map((c) => [c.type, c.to, c.message]), [["added", "CSV export", 2], ["added", "Leave request form", 3]]);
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

// ---- "Removed": a removal word AND a key word shared with an earlier item of the field ----
const SALON = `03/12/26, 11:02 am - Sneha: Hi, I need a website for my salon Glow
03/12/26, 11:03 am - Sneha: Pages: Home, Services, Prices and Contact. Budget ₹18,000
03/12/26, 11:20 am - Jay: Great! Any deadline?
07/12/26, 9:30 am - Sneha: Sorry, budget is now ₹14,000 max, and drop the Prices page`;
const salonReview = (later) => buildReview(SALON, { items: [
  { field: "pages", text: "Home, Services, Prices and Contact pages", label: "Confirmed", quote: "Pages: Home, Services, Prices and Contact", message: 2 },
  { field: "budget", text: "₹18,000", label: "Confirmed", quote: "Budget ₹18,000", message: 2 },
  { field: "budget", text: "₹14,000", label: "Confirmed", quote: "budget is now ₹14,000 max", message: 4 },
  later,
], questions: [] }, { messages: parseThread(SALON) });

test("'drop the Prices page' after the pages were listed is Removed, not Added later", () => {
  const r = salonReview({ field: "pages", text: "Remove Prices page", label: "Confirmed", quote: "drop the Prices page", message: 4 });
  const c = r.changes.find((x) => x.field === "pages");
  assert.equal(c.type, "removed");
  assert.equal(c.message, 4);
  assert.equal(c.fromMessage, 2);
  assert.match(changeLineOf(r), /Removed \(M4\): Remove Prices page \[Pages or screens\], asked for in M2/);
  assert.match(r.changeSummary, /1 page removed/);
  assert.ok(r.fields.find((f) => f.id === "pages").history.some((h) => h.removed && h.message === 4));
  assert.match(toMarkdown(r), /- Removed \(M4\)/);
});
const changeLineOf = (r) => toMarkdown(r).split("\n").find((l) => l.startsWith("- Removed")) || "";

test("a removal word without a shared key word keeps the normal label", () => {
  // "remove the About page": no earlier pages item mentions About.
  const t = "03/12/26, 11:02 am - Sneha: Pages: Home and Services\n03/12/26, 11:20 am - Jay: Ok\n05/12/26, 9:00 am - Sneha: Please remove the About page";
  const r = buildReview(t, { items: [
    { field: "pages", text: "Home and Services pages", label: "Confirmed", quote: "Pages: Home and Services", message: 1 },
    { field: "pages", text: "Remove About page", label: "Confirmed", quote: "remove the About page", message: 3 },
  ], questions: [] }, { messages: parseThread(t) });
  assert.deepEqual(r.changes.map((c) => [c.type, c.message]), [["added", 3]]);
  assert.equal(isRemoval({ quote: "remove the About page", text: "Remove About page" }, { quote: "Pages: Home, Services, Prices and Contact", text: "Home, Services pages" }), false);
  assert.equal(isRemoval({ quote: "dropdown menu please", text: "Dropdown menu" }, { quote: "a menu page", text: "Menu page" }), false, "'drop' inside 'dropdown' is not a removal word");
});

test("'no online payment' in the FIRST message is never Removed (nothing to remove yet)", () => {
  const t = "12/12/26, 10:00 am - Priya: Website for my bakery with a menu. No online payment, only WhatsApp orders.\n12/12/26, 10:30 am - Jay: Noted!";
  const r = buildReview(t, { items: [
    { field: "features", text: "Menu", label: "Confirmed", quote: "with a menu", message: 1 },
    { field: "features", text: "No online payment", label: "Confirmed", quote: "No online payment", message: 1 },
  ], questions: [] }, { messages: parseThread(t) });
  assert.deepEqual(r.changes, []);
  assert.ok(!r.items.some((i) => i.change === "removed"));
});

test("a later 'X' that was 'no X' before stays a Contradiction (existing rule wins)", () => {
  assert.deepEqual(byType("contradiction").map((c) => c.message), [6]);
  assert.equal(byType("removed").length, 0);
});

test("removal words in Hinglish, Hindi and Marathi", () => {
  const earlier = { quote: "Ek Gallery page bhi add kar do", text: "Gallery page" };
  assert.equal(isRemoval({ quote: "Gallery hata do", text: "Remove gallery" }, earlier), true);
  assert.equal(isRemoval({ quote: "gallery nahi chahiye ab", text: "No gallery" }, earlier), true);
  assert.equal(isRemoval({ quote: "गैलरी पेज हटा दो", text: "Remove gallery page" }, { quote: "गैलरी पेज भी चाहिए", text: "Gallery page" }), true);
  assert.equal(isRemoval({ quote: "मेनू पेज नको", text: "No menu page" }, { quote: "मेनू आणि संपर्क पेज हवं", text: "Menu and contact pages" }), true);
  assert.equal(isRemoval({ quote: "Gallery page bhi add kar do", text: "Gallery page" }, earlier), false, "no removal word");
});
