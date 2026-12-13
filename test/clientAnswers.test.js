import { test } from "node:test";
import assert from "node:assert/strict";
import { applyClientAnswers, answerProgress, PLACEHOLDER } from "../src/core/clientAnswers.js";
import { toMarkdown } from "../src/core/verifier.js";

const fields = [
  { id: "deliverable", label: "What is being built", status: "Confirmed", value: "Website for bakery" },
  { id: "deadline", label: "Deadline", status: "Unclear", value: PLACEHOLDER },
  { id: "budget", label: "Budget", status: "Unclear", value: PLACEHOLDER },
];
const checklist = [
  { text: "Website for bakery", status: "Confirmed" },
  { text: "Deadline: To be confirmed", status: "Unclear" },
  { text: "Budget: To be confirmed", status: "Unclear" },
];
const questions = [
  { qid: "q1", field: "deadline", question: "What exact date?" },
  { qid: "q2", field: "budget", question: "What budget?" },
  { qid: "q3", field: "design", question: "Any sites you like?" },
];
const ans = (text, status, answeredAt) => ({ text, status, reason: status === "Confirmed" ? "ok" : "hint", answeredAt });

test("a Confirmed answer fills the field and the checklist line", () => {
  const r = applyClientAnswers({ fields, checklist, questions, answers: { q1: ans("20 January", "Confirmed", 100) } });
  const deadline = r.fields.find((f) => f.id === "deadline");
  assert.equal(deadline.value, "20 January");
  assert.equal(deadline.status, "Confirmed");
  assert.equal(deadline.source, "client");
  assert.deepEqual(r.checklist[1], { text: "Deadline: 20 January", status: "Confirmed" });
  assert.deepEqual(r.changed, ["deadline"]);
});

test("an Unclear answer keeps 'To be confirmed' but stores the client's words", () => {
  const r = applyClientAnswers({ fields, checklist, questions, answers: { q2: ans("tight", "Unclear", 100) } });
  const budget = r.fields.find((f) => f.id === "budget");
  assert.equal(budget.value, PLACEHOLDER);
  assert.equal(budget.clientAnswer.text, "tight");
  assert.equal(r.checklist[2].text, "Budget: To be confirmed");
});

test("answers already applied are not applied again, so manual edits survive polling", () => {
  const first = applyClientAnswers({ fields, checklist, questions, answers: { q1: ans("20 January", "Confirmed", 100) } });
  const edited = first.fields.map((f) => (f.id === "deadline" ? { ...f, value: "20 January, 10 am launch" } : f));
  const again = applyClientAnswers({ fields: edited, checklist: first.checklist, questions, answers: { q1: ans("20 January", "Confirmed", 100) }, applied: first.applied });
  assert.equal(again.changed.length, 0);
  assert.equal(again.fields.find((f) => f.id === "deadline").value, "20 January, 10 am launch");
});

test("a newer unclear answer re-opens a field the client had confirmed", () => {
  const first = applyClientAnswers({ fields, checklist, questions, answers: { q1: ans("20 January", "Confirmed", 100) } });
  const second = applyClientAnswers({ fields: first.fields, checklist: first.checklist, questions, answers: { q1: ans("ASAP", "Unclear", 200) }, applied: first.applied });
  const deadline = second.fields.find((f) => f.id === "deadline");
  assert.equal(deadline.value, PLACEHOLDER);
  assert.equal(deadline.status, "Unclear");
});

test("a field missing from the brief is added in the right order", () => {
  const r = applyClientAnswers({ fields, checklist, questions, answers: { q3: ans("like apple.com", "Confirmed", 100) } });
  assert.deepEqual(r.fields.map((f) => f.id), ["deliverable", "design", "deadline", "budget"]);
  assert.equal(r.fields.find((f) => f.id === "design").value, "like apple.com");
});

test("a value confirmed by the request is kept when the client adds to it", () => {
  const qs = [{ qid: "q1", field: "deliverable", question: "Anything else to build?" }];
  const r = applyClientAnswers({ fields, checklist, questions: qs, answers: { q1: ans("plus an online order form", "Confirmed", 100) } });
  assert.equal(r.fields[0].value, "Website for bakery; plus an online order form");
});

test("markdown export marks client answers", () => {
  const r = applyClientAnswers({ fields, checklist, questions, answers: { q1: ans("20 January", "Confirmed", 1), q2: ans("tight", "Unclear", 2) } });
  const md = toMarkdown({ request: "x", items: [], fields: r.fields, checklist: r.checklist, questions: [] });
  assert.match(md, /\*\*Deadline:\*\* 20 January \(client answer\)/);
  assert.match(md, /\*\*Budget:\*\* To be confirmed \(client said "tight", still unclear\)/);
});

test("progress counts answered and confirmed", () => {
  const p = answerProgress(questions, { q1: ans("20 January", "Confirmed", 1), q2: ans("tight", "Unclear", 2) });
  assert.deepEqual(p, { total: 3, answered: 2, confirmed: 1 });
});
