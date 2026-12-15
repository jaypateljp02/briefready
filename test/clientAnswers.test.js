// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyClientAnswers, answerProgress, shareTitle, timeAgo, PLACEHOLDER, fieldStatusLabel } from "../src/core/clientAnswers.js";
import { toMarkdown } from "../src/core/verifier.js";

const FIELDS = [
  { id: "deliverable", label: "What is being built", status: "Confirmed", value: "Bakery website" },
  { id: "deadline", label: "Deadline", status: "Unclear", value: PLACEHOLDER },
  { id: "budget", label: "Budget", status: "Missing", value: PLACEHOLDER },
];
const QUESTIONS = [
  { qid: "q1", field: "deadline", question: "What exact date?" },
  { qid: "q2", field: "budget", question: "What budget?" },
  { qid: "q3", field: "design", question: "Any sites you like?" },
];
const ok = (text, at = 1000) => ({ text, status: "Confirmed", code: "ok", reason: "Clear answer.", answeredAt: at });
const vague = (text, at = 1000) => ({ text, status: "Unclear", code: "vague", term: text, reason: "...", answeredAt: at });

test("a confirmed answer fills the field and marks it as from the client", () => {
  const out = applyClientAnswers(FIELDS, QUESTIONS, { q1: ok("20 January") });
  const deadline = out.find((f) => f.id === "deadline");
  assert.equal(deadline.value, "20 January");
  assert.equal(deadline.status, "Confirmed");
  assert.equal(deadline.fromClient, true);
});

test("an unclear answer never fills the field, but keeps the client's words", () => {
  const out = applyClientAnswers(FIELDS, QUESTIONS, { q1: vague("ASAP") });
  const deadline = out.find((f) => f.id === "deadline");
  assert.equal(deadline.value, PLACEHOLDER);
  assert.equal(deadline.status, "Unclear");
  assert.equal(deadline.clientAnswers[0].text, "ASAP");
});

test("the base fields are never changed and the result is the same every time", () => {
  const copy = JSON.parse(JSON.stringify(FIELDS));
  const a = applyClientAnswers(FIELDS, QUESTIONS, { q1: ok("20 January") });
  const b = applyClientAnswers(FIELDS, QUESTIONS, { q1: ok("20 January") });
  assert.deepEqual(FIELDS, copy);
  assert.deepEqual(a, b);
});

test("a field the brief did not show yet is added in the usual order", () => {
  const out = applyClientAnswers(FIELDS, QUESTIONS, { q3: ok("Like stripe.com") });
  assert.deepEqual(out.map((f) => f.id), ["deliverable", "design", "deadline", "budget"]);
  assert.equal(out.find((f) => f.id === "design").value, "Like stripe.com");
});

test("a confirmed client answer is added after a value the request already confirmed", () => {
  const qs = [{ qid: "q1", field: "deliverable", question: "Anything else?" }];
  const out = applyClientAnswers(FIELDS, qs, { q1: ok("Also a menu PDF") });
  assert.equal(out[0].value, "Bakery website; Also a menu PDF");
});

test("the freelancer's own edits win over client answers", () => {
  const edited = FIELDS.map((f) => (f.id === "deadline" ? { ...f, value: "15 Jan (agreed on call)", manual: true } : f));
  const out = applyClientAnswers(edited, QUESTIONS, { q1: ok("20 January") });
  assert.equal(out.find((f) => f.id === "deadline").value, "15 Jan (agreed on call)");
});

test("progress counts answered and confirmed", () => {
  assert.deepEqual(answerProgress(QUESTIONS, { q1: ok("20 Jan"), q2: vague("cheap") }), { total: 3, answered: 2, confirmed: 1, allAnswered: false });
  assert.equal(answerProgress(QUESTIONS, { q1: ok("a"), q2: ok("b"), q3: ok("c") }).allAnswered, true);
  assert.equal(answerProgress([], {}).allAnswered, false);
});

test("share title comes from a confirmed deliverable only", () => {
  assert.equal(shareTitle(FIELDS), "Bakery website");
  assert.equal(shareTitle([{ id: "deliverable", status: "Unclear", value: PLACEHOLDER }]), "Your project");
});

test("time ago reads naturally", () => {
  assert.equal(timeAgo(0, 10_000), "just now");
  assert.equal(timeAgo(0, 120_000), "2 min ago");
  assert.equal(timeAgo(0, 3 * 3600_000), "3 h ago");
});

test("markdown marks values that came from the client", () => {
  const fields = applyClientAnswers(FIELDS, QUESTIONS, { q1: ok("20 January") });
  const md = toMarkdown({ request: "x", fields, items: [], checklist: [], questions: [] });
  assert.match(md, /\*\*Deadline:\*\* 20 January \(client answer\)/);
  assert.match(md, /\*\*Budget:\*\* To be confirmed$/m);
  assert.doesNotMatch(md, /## Client answers/);
  const withAnswers = toMarkdown({ request: "x", fields, items: [], checklist: [], questions: [], clientAnswers: [{ question: "What budget?", text: "cheap", status: "Unclear" }] });
  assert.match(withAnswers, /## Client answers\n\n- What budget\?\n {2}- cheap \(Unclear\)/);
});

test("a field the freelancer typed into becomes Confirmed (edited by you)", () => {
  const fields = [
    { id: "budget", label: "Budget", status: "Unclear", value: "To be confirmed", manual: true },
    { id: "deadline", label: "Deadline", status: "Missing", value: "20 Jan", manual: true },
    { id: "pages", label: "Pages", status: "Unclear", value: "  ", manual: true },
    { id: "design", label: "Design", status: "Confirmed", value: "Modern" },
  ];
  const out = applyClientAnswers(fields, [], {});
  const by = Object.fromEntries(out.map((f) => [f.id, f]));
  assert.equal(by.deadline.status, "Confirmed");
  assert.equal(fieldStatusLabel(by.deadline), "Confirmed (edited by you)");
  assert.equal(by.budget.status, "Missing", "typing the placeholder back is not a value");
  assert.equal(by.pages.status, "Missing", "a cleared field is Missing again");
  assert.equal(fieldStatusLabel(by.design), "Confirmed");
  assert.match(toMarkdown({ request: "x", items: [], fields: out, checklist: [], questions: [] }), /\*\*Deadline:\*\* 20 Jan \(edited by you\)/);
});

test("a client answer is labelled, and the freelancer's own edit still wins", () => {
  const qs = [{ qid: "q1", field: "deadline", question: "When?" }];
  const ans = { q1: { text: "20 January", status: "Confirmed", answeredAt: 1 } };
  const [fromClient] = applyClientAnswers([{ id: "deadline", label: "Deadline", status: "Missing", value: "To be confirmed" }], qs, ans);
  assert.equal(fieldStatusLabel(fromClient), "Confirmed (client answer)");
  const [mine] = applyClientAnswers([{ id: "deadline", label: "Deadline", status: "Missing", value: "25 Jan", manual: true }], qs, ans);
  assert.equal(mine.value, "25 Jan");
  assert.equal(fieldStatusLabel(mine), "Confirmed (edited by you)");
});
