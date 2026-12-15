// BriefReady verifier: the part of the product that decides what counts as Confirmed.
// The AI only proposes items. This code checks every quote against the original
// request, flags vague words with fixed rules, and adds missing brief fields.
// Pure JavaScript, no dependencies: runs in the browser and on the server.

import { BRIEF_FIELDS, FIELD_IDS, FIELD_PRIORITY, VAGUE_TERMS, TERM_FIELD } from "./rules.js";
import { detectChanges, summarizeChanges } from "./scope.js";
import { messageAt } from "./thread.js";
import { detectLanguage } from "./language.js";

const LABELS = ["Confirmed", "Unclear", "Missing"];
const MAX_QUESTIONS = 8;

// ---------- 1. Text normalisation with a position map ----------

// Devanagari digits ०-९ -> 0-9, so "₹१५,०००" and "₹15,000" are the same amount.
export function toAsciiDigits(text) {
  return String(text).replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

// Lower-cases, straightens quotes, turns punctuation into spaces and collapses
// spaces. Keeps a map from each normalised character back to the original
// position, so a match can be highlighted in the original text.
// \p{M} keeps combining marks (Hindi/Marathi vowel signs like ा ि े ं ्) inside
// words; without it "दिन" and "दान" would both become "द न". The danda । and
// double danda ॥ are punctuation (\p{P}), so they become spaces like "." does.
export function normalizeWithMap(text) {
  let norm = "";
  const map = [];
  let lastWasSpace = true;
  for (let i = 0; i < text.length; i++) {
    let ch = toAsciiDigits(text[i].toLowerCase());
    if (/[\u2018\u2019\u201C\u201D'"`]/.test(ch)) ch = " ";
    const isWord = /[\p{L}\p{M}\p{N}₹$€£%]/u.test(ch);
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
// language: "en" | "hi" | "mr" | "hinglish"; detected from the text if not given.
// Some words only count in some languages (e.g. "भारी" = "great" in Marathi, "heavy" in
// Hindi; "mast" is also an English word), listed in the term's "languages".
export function findVagueTerms(request, language) {
  const hits = [];
  let lang = language;
  for (const { term, question, languages } of VAGUE_TERMS) {
    if (languages) {
      lang ??= detectLanguage(request);
      if (!languages.includes(lang)) continue;
    }
    // Whole words only; \p{M} so a vowel sign right after a match still counts as "inside a word".
    const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escapeRegex(term)}(?![\\p{L}\\p{M}\\p{N}])`, "giu");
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

// In a conversation, the quote must be inside the message the AI names.
function locateInMessage(text, messages, messageNo, quote) {
  const msg = messages.find((m) => m.index === Number(messageNo));
  if (!msg) return null;
  const found = locateQuote(text.slice(msg.start, msg.end), quote);
  return found ? { start: found.start + msg.start, end: found.end + msg.start } : null;
}

// request: the original text the user pasted.
// ai: the model's JSON ({ items, questions }) or null for rule-only mode.
// options.messages: for a conversation, the messages from parseThread(request).
export function buildReview(request, ai, options = {}) {
  const text = String(request || "");
  const messages = Array.isArray(options.messages) && options.messages.length ? options.messages : null;
  const language = detectLanguage(text);
  const vague = findVagueTerms(text, language);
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
      const span = messages ? locateInMessage(text, messages, raw.message, raw.quote) : locateQuote(text, raw.quote);
      if (span) {
        item.span = span;
        item.quote = text.slice(span.start, span.end);
        if (messages) {
          item.message = messageAt(messages, span.start).index;
          if (raw.relation === "contradicts" && raw.relatesQuote) item._ai = { relatesTo: raw.relatesTo, relatesQuote: raw.relatesQuote };
        }
        // A deadline or budget is not confirmed if its only evidence is a vague word.
        if (label === "Confirmed" && (field === "deadline" || field === "budget")) {
          const vagueInside = vague.some((v) => v.field === field && overlaps(v, span));
          if (vagueInside && !/\d/.test(toAsciiDigits(item.quote))) {
            item.label = "Unclear";
            item.note = "Uses vague wording, so it cannot be confirmed.";
          }
        }
      } else {
        // The core rule: no matching quote, never Confirmed.
        item.label = "Unclear";
        item.note = messages
          ? `The AI's quote was not found in message ${Number(raw.message) || "?"}, so this cannot be confirmed.`
          : "The AI's quote was not found in the request, so this cannot be confirmed.";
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
      ...(messages ? { message: messageAt(messages, v.start)?.index ?? null } : {}),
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

  // 5c2. Conversation: what was added, changed or contradicted later (decided by code).
  const changes = messages ? detectChanges(items, messages, text) : [];
  for (const it of items) delete it._ai;

  // 5d. Status per field. A value replaced in a later message is left out (kept as history).
  const fields = BRIEF_FIELDS.map((f) => {
    const mine = items.filter((it) => it.field === f.id);
    const confirmed = mine.filter((it) => it.label === "Confirmed");
    const current = confirmed.filter((it) => !it.superseded);
    const status = confirmed.length ? "Confirmed" : mine.some((it) => it.label === "Unclear") ? "Unclear" : mine.length ? "Missing" : null;
    const field = {
      id: f.id,
      label: f.label,
      status,
      value: current.length ? current.map((it) => it.text).join("; ") : "To be confirmed",
    };
    if (changes.some((c) => c.field === f.id)) {
      field.history = confirmed
        .filter((it) => it.message != null)
        .sort((a, b) => a.message - b.message)
        .map((it) => ({ text: it.text, message: it.message, ...(it.superseded ? { replaced: true } : {}), ...(it.change === "removed" ? { removed: true } : {}) }));
    }
    return field;
  }).filter((f) => f.status !== null);

  // 5e. Checklist: confirmed deliverables, then every open field.
  const checklist = [];
  for (const it of items) {
    if (it.label === "Confirmed" && !it.superseded && ["deliverable", "pages", "features", "content", "design", "done"].includes(it.field)) {
      checklist.push({ text: it.text, status: "Confirmed" });
    }
  }
  for (const f of fields) {
    if (f.status !== "Confirmed") checklist.push({ text: `${f.label}: To be confirmed`, status: f.status });
  }

  const sorted = sortItems(items);
  const review = {
    request: text,
    items: sorted,
    vagueTerms: vague,
    fields,
    checklist,
    questions: buildQuestions(items, fields, ai, changes),
    counts: {
      confirmed: items.filter((i) => i.label === "Confirmed").length,
      unclear: items.filter((i) => i.label === "Unclear").length,
      missing: items.filter((i) => i.label === "Missing").length,
      unverified: items.filter((i) => i.source === "ai-unverified").length,
    },
    mode: ai ? "ai+rules" : "rules-only",
    language,
  };
  if (messages) {
    review.messages = messages;
    // Each change points at its item by position in review.items, for click-to-source.
    review.changes = changes.map(({ item, ...c }) => ({ ...c, itemIdx: sorted.indexOf(item) }));
    review.changeSummary = summarizeChanges(changes);
    review.counts.changes = changes.length;
  }
  return review;
}

function sortItems(items) {
  const rank = { Confirmed: 0, Unclear: 1, Missing: 2 };
  return [...items].sort((a, b) => rank[a.label] - rank[b.label] || FIELD_PRIORITY.indexOf(a.field) - FIELD_PRIORITY.indexOf(b.field));
}

// ---------- 6. Questions for the client ----------

function questionKey(q) {
  return normalizeWithMap(q).norm;
}

function buildQuestions(items, fields, ai, changes = []) {
  const out = [];
  const keys = new Set();
  // source says where a question came from, so it can be sent in Hindi/Marathi:
  // "template" / "vague" / "contradiction" use hand-written translations (i18n.js),
  // "ai" (and questions the freelancer edits) are translated by /api/translate.
  const add = (question, field, source, extra = {}) => {
    if (!question || out.length >= MAX_QUESTIONS) return;
    const k = questionKey(question);
    if (!k || keys.has(k)) return;
    keys.add(k);
    out.push({ question: question.trim(), field, source, ...extra });
  };

  // A verified contradiction is the most important thing to clear up.
  for (const c of changes) {
    if (c.type === "contradiction") {
      add(`Earlier you wrote "${c.otherQuote}", but later "${c.quote}". Which one is right?`, c.field, "contradiction", { before: c.otherQuote, after: c.quote });
    }
  }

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
    if (fromAi) add(fromAi.question, f.id, "ai");
    else if (fromVague) add(fromVague.question, f.id, "vague", { term: fromVague.quote });
    else add(fallback, f.id, "template");
  }
  // Then any other AI questions, in the AI's order.
  for (const q of aiQs) add(q.question, q.field, "ai");

  return out.map((q, i) => ({ priority: i + 1, ...q }));
}

// ---------- 7. Copy as Markdown ----------

export function toMarkdown(review) {
  const lines = ["# Draft project brief", ""];
  lines.push(review.messages ? "## Original conversation" : "## Original request", "", ...review.request.split("\n").map((l) => `> ${l}`), "");
  if (review.changes?.length) {
    lines.push("## Scope changes", "", review.changeSummary, "");
    for (const c of review.changes) lines.push(`- ${changeLine(c)}`);
    lines.push("");
  }
  lines.push("## Brief", "");
  for (const f of review.fields) lines.push(`- **${f.label}:** ${f.value}${f.edited ? " (edited by you)" : f.fromClient ? " (client answer)" : ""}`);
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
  // Answers that came back through the client link: [{ question, text, status }].
  if (review.clientAnswers?.length) {
    lines.push("", "## Client answers", "");
    for (const a of review.clientAnswers) lines.push(`- ${a.question}`, `  - ${a.text} (${a.status})`);
  }
  return lines.join("\n");
}

// One line per scope change, e.g. 'Budget changed: "₹10,000" (M1) → "₹15,000" (M4)'.
export function changeLine(c) {
  const label = BRIEF_FIELDS.find((f) => f.id === c.field)?.label || c.field;
  if (c.type === "changed") return `${label} changed: "${c.from}" (M${c.fromMessage}) → "${c.to}" (M${c.message})`;
  if (c.type === "removed") return `Removed (M${c.message}): ${c.to} [${label}], asked for in M${c.fromMessage}: "${c.from}"`;
  if (c.type === "contradiction") return `Contradiction (${label}): "${c.otherQuote}" (M${c.otherMessage}) vs "${c.quote}" (M${c.message})`;
  return `Added later (M${c.message}): ${c.to} [${label}]`;
}

export function questionsToText(review) {
  return review.questions.map((q, i) => `${i + 1}. ${q.question}`).join("\n");
}
