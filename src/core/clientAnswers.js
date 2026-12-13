// Merges verified client answers into the freelancer's brief and checklist.
// Pure function (no network, no React) so it can be tested.
//
// Rules:
// - Only answers the answer verifier marked "Confirmed" fill a brief field.
// - An "Unclear" answer leaves the field as "To be confirmed" but keeps the client's words,
//   so the freelancer can see what they said and why it is not clear yet.
// - Each answer is applied once (tracked by its answeredAt time), so the freelancer's own
//   edits are not overwritten on the next poll unless the client sends a newer answer.
// - The latest answer for a field wins.

import { BRIEF_FIELDS } from "./rules.js";

export const PLACEHOLDER = "To be confirmed";
const ORDER = BRIEF_FIELDS.map((f) => f.id);

export function applyClientAnswers({ fields, checklist, questions, answers, applied = {} }) {
  const nextFields = fields.map((f) => ({ ...f }));
  const nextChecklist = checklist.map((c) => ({ ...c }));
  const nextApplied = { ...applied };
  const changed = [];

  const fresh = (questions || [])
    .map((q) => ({ q, a: answers?.[q.qid] }))
    .filter(({ q, a }) => a && typeof a.answeredAt === "number" && a.answeredAt > (applied[q.qid] || 0))
    .sort((x, y) => x.a.answeredAt - y.a.answeredAt);

  for (const { q, a } of fresh) {
    nextApplied[q.qid] = a.answeredAt;

    let f = nextFields.find((x) => x.id === q.field);
    if (!f) {
      // The field was not in the brief yet (e.g. "Look and style" when the request never mentioned it).
      const def = BRIEF_FIELDS.find((x) => x.id === q.field) || BRIEF_FIELDS.find((x) => x.id === "other");
      f = { id: def.id, label: def.label, status: "Missing", value: PLACEHOLDER };
      nextFields.push(f);
    }

    if (a.status === "Confirmed") {
      // Keep anything the request itself confirmed, and add the client's answer to it.
      if (f.status === "Confirmed" && f.source !== "client" && f.value !== PLACEHOLDER) f.requestValue = f.value;
      f.value = f.requestValue ? `${f.requestValue}; ${a.text}` : a.text;
      f.status = "Confirmed";
      f.source = "client";
    } else if (f.source === "client" && f.clientAnswer?.qid === q.qid) {
      // The client replaced a clear answer with an unclear one: the field is open again.
      f.value = f.requestValue || PLACEHOLDER;
      f.status = f.requestValue ? "Confirmed" : "Unclear";
      f.source = f.requestValue ? "request" : undefined;
    } else if (f.status !== "Confirmed") {
      f.status = "Unclear";
    }
    f.clientAnswer = { qid: q.qid, question: q.question, text: a.text, status: a.status, reason: a.reason, answeredAt: a.answeredAt };
    f.updatedAt = a.answeredAt;
    if (!changed.includes(f.id)) changed.push(f.id);

    // Keep the checklist line for this field in step with the brief.
    const prefix = `${f.label}:`;
    const idx = nextChecklist.findIndex((c) => c.text.startsWith(prefix));
    if (f.status === "Confirmed") {
      const line = { text: `${f.label}: ${f.value}`, status: "Confirmed" };
      if (idx >= 0) nextChecklist[idx] = line;
      else nextChecklist.push(line);
    } else if (idx >= 0) {
      nextChecklist[idx] = { text: `${f.label}: ${PLACEHOLDER}`, status: f.status };
    }
  }

  nextFields.sort((x, y) => ORDER.indexOf(x.id) - ORDER.indexOf(y.id));
  return { fields: nextFields, checklist: nextChecklist, applied: nextApplied, changed };
}

// "Client answered 4 of 7 · 3 confirmed"
export function answerProgress(questions, answers) {
  const list = (questions || []).map((q) => answers?.[q.qid]).filter((a) => a && a.text);
  return {
    total: (questions || []).length,
    answered: list.length,
    confirmed: list.filter((a) => a.status === "Confirmed").length,
  };
}
