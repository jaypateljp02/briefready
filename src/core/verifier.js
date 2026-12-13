// BriefReady verifier: the part of the product that decides what counts as Confirmed.
// The AI only proposes items. This code checks every quote against the original
// request, flags vague words with fixed rules, and adds missing brief fields.
// Pure JavaScript, no dependencies: runs in the browser and on the server.

import { BRIEF_FIELDS, FIELD_IDS, FIELD_PRIORITY, VAGUE_TERMS, TERM_FIELD } from "./rules.js";

const LABELS = ["Confirmed", "Unclear", "Missing"];
const MAX_QUESTIONS = 8;

// ---------- 1. Text normalisation with a position map ----------

// Lower-cases, straightens quotes, turns punctuation into spaces and collapses
// spaces. Keeps a map from each normalised character back to the original
// position, so a match can be highlighted in the original text.
export function normalizeWithMap(text) {
  let norm = "";
  const map = [];
  let lastWasSpace = true;
  for (let i = 0; i < text.length; i++) {
    let ch = text[i].toLowerCase();
    if (/[\u2018\u2019\u201C\u201D'"`]/.test(ch)) ch = " ";
    const isWord = /[\p{L}\p{N}₹$€£%]/u.test(ch);
    if (isWord) {
      norm += ch;
      map.push(i);
      lastWasSpace = false;
    } else if (!lastWasSpace) {
      norm += " ";
      map.push(i);
      lastWasSpace = true;
    }
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

// ---------- 2. Quote check ----------

// Returns { start, end } in the original request, or null if the quote is not there.
export function locateQuote(request, quote) {
  if (typeof quote !== "string") return null;
  const q = normalizeWithMap(quote).norm;
  if (q.length < 2) return null;
  const { norm, map } = normalizeWithMap(request);
  const at = norm.indexOf(q);
  if (at === -1) return null;
  return { start: map[at], end: map[at + q.length - 1] + 1 };
}

// ---------- 3. Vague-term detector ----------

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[ -]/g, "[\\s-]+");
}

// Finds vague words in the request. Longer phrases win over shorter overlapping ones.
export function findVagueTerms(request) {
  const hits = [];
  for (const { term, question } of VAGUE_TERMS) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(term)}(?![\\p{L}\\p{N}])`, "giu");
    for (const m of request.matchAll(re)) {
      hits.push({ term, text: m[0], start: m.index, end: m.index + m[0].length, question, field: TERM_FIELD[term] || "other" });
    }
  }
  hits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const kept = [];
  for (const h of hits) {
    if (!kept.some((k) => h.start < k.end && k.start < h.end)) kept.push(h);
  }
  return kept;
}

// ---------- 4. Cleaning what the AI returned ----------

function cleanLabel(label) {
  const l = String(label || "").trim().toLowerCase();
  return LABELS.find((x) => x.toLowerCase() === l) || "Unclear";
}

function cleanField(field) {
  const f = String(field || "").trim().toLowerCase();
  return FIELD_IDS.includes(f) ? f : "other";
}

function overlaps(a, b) {
  return a && b && a.start < b.end && b.start < a.end;
}

// ---------- 5. Building the review ----------

// request: the original text the user pasted.
// ai: the model's JSON ({ items, questions }) or null for rule-only mode.
export function buildReview(request, ai) {
  const text = String(request || "");
  const vague = findVagueTerms(text);
  const items = [];
  const seen = new Set();

  // 5a. Check every AI item against the original text.
  const aiItems = Array.isArray(ai?.items) ? ai.items : [];
  for (const raw of aiItems) {
    if (!raw || typeof raw.text !== "string" || !raw.text.trim()) continue;
    const field = cleanField(raw.field);
    let label = cleanLabel(raw.label);
    const item = { field, text: raw.text.trim().slice(0, 200), label, quote: null, span: null, note: "", source: "ai" };

    if (label !== "Missing") {
      const span = locateQuote(text, raw.quote);
      if (span) {
        item.span = span;
        item.quote = text.slice(span.start, span.end);
        // A deadline or budget is not confirmed if its only evidence is a vague word.
        if (label === "Confirmed" && (field === "deadline" || field === "budget")) {
          const vagueInside = vague.some((v) => v.field === field && overlaps(v, span));
          if (vagueInside && !/\d/.test(item.quote)) {
            item.label = "Unclear";
            item.note = "Uses vague wording, so it cannot be confirmed.";
          }
        }
      } else {
        // The core rule: no matching quote, never Confirmed.
        item.label = "Unclear";
        item.note = "The AI's quote was not found in the request, so this cannot be confirmed.";
        item.source = "ai-unverified";
      }
    }

    const key = `${item.field}|${item.text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }

  // 5b. Every vague word becomes an Unclear item, unless an Unclear item already covers it.
  for (const v of vague) {
    const covered = items.some((it) => it.label === "Unclear" && overlaps(it.span, v));
    if (covered) continue;
    items.push({
      field: v.field,
      text: `Vague wording: "${v.text}"`,
      label: "Unclear",
      quote: v.text,
      span: { start: v.start, end: v.end },
      note: "Flagged by the vague-word rules.",
      source: "rules",
      question: v.question,
    });
  }

  // 5c. Required fields with nothing confirmed or unclear become Missing.
  for (const f of BRIEF_FIELDS) {
    if (!f.required) continue;
    const has = items.some((it) => it.field === f.id && it.label !== "Missing");
    const alreadyMissing = items.some((it) => it.field === f.id && it.label === "Missing");
    if (!has && !alreadyMissing) {
      items.push({ field: f.id, text: `${f.label} not stated`, label: "Missing", quote: null, span: null, note: "Not mentioned in the request.", source: "rules" });
    }
    // If something real was found for this field, drop an AI "Missing" for it.
    if (has) {
      for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].field === f.id && items[i].label === "Missing") items.splice(i, 1);
      }
    }
  }

  // 5d. Status per field.
  const fields = BRIEF_FIELDS.map((f) => {
    const mine = items.filter((it) => it.field === f.id);
    const confirmed = mine.filter((it) => it.label === "Confirmed");
    const status = confirmed.length ? "Confirmed" : mine.some((it) => it.label === "Unclear") ? "Unclear" : mine.length ? "Missing" : null;
    return {
      id: f.id,
      label: f.label,
      status,
      value: confirmed.length ? confirmed.map((it) => it.text).join("; ") : "To be confirmed",
    };
  }).filter((f) => f.status !== null);

  // 5e. Checklist: confirmed deliverables, then every open field.
  const checklist = [];
  for (const it of items) {
    if (it.label === "Confirmed" && ["deliverable", "pages", "features", "content", "design", "done"].includes(it.field)) {
      checklist.push({ text: it.text, status: "Confirmed" });
    }
  }
  for (const f of fields) {
    if (f.status !== "Confirmed") checklist.push({ text: `${f.label}: To be confirmed`, status: f.status });
  }

  return {
    request: text,
    items: sortItems(items),
    vagueTerms: vague,
    fields,
    checklist,
    questions: buildQuestions(items, fields, ai),
    counts: {
      confirmed: items.filter((i) => i.label === "Confirmed").length,
      unclear: items.filter((i) => i.label === "Unclear").length,
      missing: items.filter((i) => i.label === "Missing").length,
      unverified: items.filter((i) => i.source === "ai-unverified").length,
    },
    mode: ai ? "ai+rules" : "rules-only",
  };
}

function sortItems(items) {
  const rank = { Confirmed: 0, Unclear: 1, Missing: 2 };
  return [...items].sort((a, b) => rank[a.label] - rank[b.label] || FIELD_PRIORITY.indexOf(a.field) - FIELD_PRIORITY.indexOf(b.field));
}

// ---------- 6. Questions for the client ----------

function questionKey(q) {
  return normalizeWithMap(q).norm;
}

function buildQuestions(items, fields, ai) {
  const out = [];
  const keys = new Set();
  const add = (question, field) => {
    if (!question || out.length >= MAX_QUESTIONS) return;
    const k = questionKey(question);
    if (!k || keys.has(k)) return;
    keys.add(k);
    out.push({ question: question.trim(), field });
  };

  // One question per open field, most important field first.
  const open = fields.filter((f) => f.status !== "Confirmed");
  open.sort((a, b) => FIELD_PRIORITY.indexOf(a.id) - FIELD_PRIORITY.indexOf(b.id));
  const aiQs = (Array.isArray(ai?.questions) ? ai.questions : [])
    .filter((q) => q && typeof q.question === "string" && q.question.trim())
    .map((q) => ({ question: q.question.trim().slice(0, 240), field: cleanField(q.field), priority: Number(q.priority) || 99 }))
    .sort((a, b) => a.priority - b.priority);

  for (const f of open) {
    const fromAi = aiQs.find((q) => q.field === f.id);
    const fromVague = items.find((it) => it.field === f.id && it.question);
    const fallback = BRIEF_FIELDS.find((x) => x.id === f.id).question;
    add(fromAi?.question || fromVague?.question || fallback, f.id);
  }
  // Then any other AI questions, in the AI's order.
  for (const q of aiQs) add(q.question, q.field);

  return out.map((q, i) => ({ priority: i + 1, ...q }));
}

// ---------- 7. Copy as Markdown ----------

export function toMarkdown(review) {
  const lines = ["# Draft project brief", ""];
  lines.push("## Original request", "", ...review.request.split("\n").map((l) => `> ${l}`), "");
  lines.push("## Brief", "");
  for (const f of review.fields) {
    let line = `- **${f.label}:** ${f.value}`;
    // Answers from the client answer link are marked, so the reader knows where they came from.
    if (f.source === "client" && f.value !== "To be confirmed") line += " (client answer)";
    else if (f.clientAnswer && f.clientAnswer.status !== "Confirmed") line += ` (client said "${f.clientAnswer.text}", still unclear)`;
    lines.push(line);
  }
  lines.push("", "## Review", "");
  for (const label of LABELS) {
    const group = review.items.filter((i) => i.label === label);
    if (!group.length) continue;
    lines.push(`### ${label}`, "");
    for (const it of group) lines.push(`- ${it.text}${it.quote && it.source !== "rules" ? ` — "${it.quote}"` : ""}`);
    lines.push("");
  }
  lines.push("## Checklist", "");
  for (const c of review.checklist) lines.push(`- [ ] ${c.text}`);
  lines.push("", "## Questions for the client", "");
  review.questions.forEach((q, i) => lines.push(`${i + 1}. ${q.question}`));
  return lines.join("\n");
}

export function questionsToText(review) {
  return review.questions.map((q, i) => `${i + 1}. ${q.question}`).join("\n");
}
