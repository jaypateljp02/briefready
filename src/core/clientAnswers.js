// How client answers flow into the freelancer's brief. Pure functions, no AI.
//
// The brief fields the freelancer edits are the "base". The fields shown on screen
// are worked out from the base plus the client's answers every time, so the same
// answers always give the same brief and nothing is merged twice.
//
// Rules:
// - Only an answer the verifier marked Confirmed can fill a field.
// - An Unclear answer never changes the value: the field stays "To be confirmed"
//   and shows the client's words and the reason, so the freelancer can follow up.
// - If the request already confirmed the field, a confirmed client answer is added after it.
// - If the freelancer typed into a field themselves (manual), their text wins and the
//   field becomes "Confirmed (edited by you)": the freelancer is the one who decides.
//   Clearing it makes it Missing again.

import { BRIEF_FIELDS } from "./rules.js";

export const PLACEHOLDER = "To be confirmed";

export function editedStatus(f) {
  if (!f.manual) return f;
  const v = String(f.value || "").trim();
  return v && v !== PLACEHOLDER ? { ...f, status: "Confirmed", edited: true } : { ...f, status: "Missing", edited: false };
}

// The label shown next to a brief field (and in the copied Markdown).
export function fieldStatusLabel(f) {
  if (f.status !== "Confirmed") return f.status;
  if (f.edited) return "Confirmed (edited by you)";
  if (f.fromClient) return "Confirmed (client answer)";
  return "Confirmed";
}

export function applyClientAnswers(fields, questions, answers) {
  const list = Array.isArray(questions) ? questions : [];
  const got = answers || {};
  const out = fields.map((f) => ({ ...f }));

  // A field may be asked about only by a question, without being in the brief yet.
  for (const q of list) {
    if (!got[q.qid] || out.some((f) => f.id === q.field)) continue;
    const def = BRIEF_FIELDS.find((d) => d.id === q.field);
    if (def) out.push({ id: def.id, label: def.label, status: "Missing", value: PLACEHOLDER });
  }
  const order = BRIEF_FIELDS.map((d) => d.id);
  out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  return out.map(editedStatus).map((f) => {
    const mine = list.filter((q) => q.field === f.id && got[q.qid]).map((q) => ({ qid: q.qid, ...got[q.qid] }));
    if (!mine.length) return f;
    const confirmed = mine.filter((a) => a.status === "Confirmed");
    const latest = mine.reduce((a, b) => ((b.answeredAt || 0) > (a.answeredAt || 0) ? b : a));
    const result = { ...f, clientAnswers: mine, answeredAt: latest.answeredAt };
    if (f.manual || !confirmed.length) return result;

    const texts = confirmed.map((a) => a.text).join("; ");
    const fromRequest = f.status === "Confirmed" && f.value && f.value !== PLACEHOLDER;
    return {
      ...result,
      status: "Confirmed",
      value: fromRequest ? `${f.value}; ${texts}` : texts,
      fromClient: true,
      confirmedAt: Math.max(...confirmed.map((a) => a.answeredAt || 0)),
    };
  });
}

// "Client answered 4 of 7 · 3 confirmed"
export function answerProgress(questions, answers) {
  const list = Array.isArray(questions) ? questions : [];
  const got = answers || {};
  const answered = list.filter((q) => got[q.qid]);
  return {
    total: list.length,
    answered: answered.length,
    confirmed: answered.filter((q) => got[q.qid].status === "Confirmed").length,
    allAnswered: list.length > 0 && answered.length === list.length,
  };
}

// Short title for the client page, from what is being built.
export function shareTitle(fields) {
  const d = fields.find((f) => f.id === "deliverable");
  const value = d && d.status === "Confirmed" && d.value !== PLACEHOLDER ? d.value : "";
  return (value.split(";")[0].trim() || "Your project").slice(0, 80);
}

// "just now", "2 min ago", "3 h ago"
export function timeAgo(ms, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}
