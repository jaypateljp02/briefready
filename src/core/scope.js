// Scope-change tracking for conversations. Decided by code, not by the AI.
//
// Input: verified review items that know which message they came from.
// - The starting point is the first message that contains a requirement, plus the
//   messages the same person sent right after it before anyone replied.
// - "Added later": a requirement that first appears in a later message.
// - "Changed": a later message gives a different deadline or budget. The newest
//   value goes in the brief; the older one is kept as history.
// - "Contradiction": only when the AI flags one AND both quotes are found by code
//   in the messages it names. Otherwise the AI's claim is ignored.

import { BRIEF_FIELDS } from "./rules.js";
import { locateQuote, normalizeWithMap, toAsciiDigits } from "./verifier.js";

// Fields that can only have one value at a time. Other fields are lists that grow.
export const SINGLE_VALUE_FIELDS = ["deadline", "budget"];

// Follow-up messages from the same person within this time still belong to the opening request.
export const BURST_MINUTES = 30;

// Reads a message time: WhatsApp "12/12/26, 10:15 pm" or an email date. Returns ms or NaN.
export function timeOf(time) {
  const s = String(time || "");
  const wa = /(\d{1,2})[/.](\d{1,2})[/.](\d{2,4}),?\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i.exec(s);
  if (wa) {
    let h = Number(wa[4]);
    const ampm = (wa[6] || "").toLowerCase(); // empty = 24-hour clock
    if (ampm === "p" && h < 12) h += 12;
    if (ampm === "a" && h === 12) h = 0;
    const y = Number(wa[3]) < 100 ? 2000 + Number(wa[3]) : Number(wa[3]);
    return Date.UTC(y, Number(wa[2]) - 1, Number(wa[1]), h, Number(wa[5]));
  }
  return Date.parse(s.replace(/\s+at\s+/i, " "));
}

export function withinMinutes(a, b, minutes) {
  const ta = timeOf(a);
  const tb = timeOf(b);
  return !Number.isNaN(ta) && !Number.isNaN(tb) && Math.abs(tb - ta) <= minutes * 60000;
}

// "No online ordering" vs "Need online ordering": the same requirement, once negated.
const NEGATION = /\b(?:no|not|don'?t|do not|doesn'?t|without|never|skip)\b|n't\b/i;
const FILLER = new Set(["no", "not", "dont", "don", "t", "do", "does", "doesn", "without", "never", "skip", "need", "needed", "needs",
  "want", "wanted", "we", "i", "required", "require", "requires", "for", "now", "the", "a", "an", "any", "actually", "also", "is", "are",
  "be", "will", "to", "of", "it", "should", "must", "have", "has", "please", "yes"]);
function coreWords(text) {
  return normalizeWithMap(text).norm.split(" ").filter((w) => w && !FILLER.has(w)).sort().join(" ");
}
export function negates(a, b) {
  const ca = coreWords(a);
  return ca !== "" && ca === coreWords(b) && NEGATION.test(a) !== NEGATION.test(b);
}

const label = (field) => BRIEF_FIELDS.find((f) => f.id === field)?.label || field;
const same = (a, b) => normalizeWithMap(a).norm === normalizeWithMap(b).norm;

// Mutates the items (adds .change and .superseded) and returns the list of changes.
// An item the AI marked as contradicting another message carries
// item._ai = { relatesTo, relatesQuote } (the verifier removes it afterwards).
export function detectChanges(items, messages, request) {
  const changes = [];
  const located = items.filter((it) => it.message != null && it.label !== "Missing");
  if (!located.length) return changes;
  // The starting point is the first message with a requirement, plus any messages the
  // same person sent straight after it, before anyone else replied.
  let base = Math.min(...located.map((it) => it.message));
  const author = messages.find((m) => m.index === base)?.author;
  for (;;) {
    const cur = messages.find((m) => m.index === base);
    const next = messages.find((m) => m.index === base + 1);
    if (!author || !next || next.author !== author || !withinMinutes(cur.time, next.time, BURST_MINUTES)) break;
    base++;
  }
  const order = (a, b) => a.message - b.message || a.span.start - b.span.start;

  for (const f of BRIEF_FIELDS) {
    const confirmed = items.filter((it) => it.field === f.id && it.label === "Confirmed" && it.message != null).sort(order);
    if (SINGLE_VALUE_FIELDS.includes(f.id)) {
      let prev = null;
      for (const it of confirmed) {
        if (!prev) {
          if (it.message > base) changes.push(mark(it, { type: "added", field: f.id, message: it.message, to: it.text, quote: it.quote }));
        } else if (it.message > prev.message && !same(it.text, prev.text)) {
          prev.superseded = true;
          changes.push(mark(it, { type: "changed", field: f.id, message: it.message, to: it.text, quote: it.quote, fromMessage: prev.message, from: prev.text }));
        } else if (it.message > prev.message) {
          continue; // the same value repeated later is not a change
        }
        prev = it;
      }
    } else {
      const seen = [];
      for (const it of confirmed) {
        if (it.message > base && !seen.some((s) => same(s.text, it.text))) {
          changes.push(mark(it, { type: "added", field: f.id, message: it.message, to: it.text, quote: it.quote }));
        }
        seen.push(it);
      }
    }
  }

  const addContradiction = (it, otherIndex, otherSpan) => {
    const duplicate = changes.some((c) => c.item === it && c.type === "contradiction") ||
      changes.some((c) => c.type === "changed" && c.field === it.field && c.message === it.message && c.fromMessage === otherIndex);
    if (duplicate) return;
    // The later message wins: the earlier, contradicted requirement leaves the brief.
    for (const old of items) {
      if (old !== it && old.span && old.span.start < otherSpan.end && otherSpan.start < old.span.end) old.superseded = true;
    }
    const i = changes.findIndex((c) => c.item === it && c.type === "added");
    if (i !== -1) changes.splice(i, 1);
    changes.push(mark(it, {
      type: "contradiction", field: it.field, message: it.message, quote: it.quote,
      otherMessage: otherIndex, otherQuote: request.slice(otherSpan.start, otherSpan.end), otherSpan,
    }));
  };

  // Contradictions found by code: the same requirement in a later message, once with "no/not".
  for (const f of BRIEF_FIELDS) {
    const confirmed = items.filter((it) => it.field === f.id && it.label === "Confirmed" && it.message != null).sort(order);
    for (let j = 0; j < confirmed.length; j++) {
      for (let i = 0; i < j; i++) {
        const [earlier, later] = [confirmed[i], confirmed[j]];
        if (later.message > earlier.message && !earlier.superseded && negates(earlier.text, later.text)) {
          addContradiction(later, earlier.message, earlier.span);
        }
      }
    }
  }

  // Contradictions the AI pointed out, kept only if code finds both quotes.
  for (const it of items) {
    if (!it._ai || it.message == null) continue;
    const other = messages.find((m) => m.index === Number(it._ai.relatesTo));
    if (!other || other.index === it.message) continue;
    const found = locateQuote(request.slice(other.start, other.end), it._ai.relatesQuote);
    if (!found) continue;
    addContradiction(it, other.index, { start: found.start + other.start, end: found.end + other.start });
  }

  return changes.sort((a, b) => a.message - b.message);
}

function mark(item, change) {
  item.change = change.type;
  return { ...change, item };
}

// Reads an amount like "₹15,000", "15k" or "1.5 lakh" as a number, or null.
export function amountOf(text) {
  const m = /(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?)?\b/i.exec(toAsciiDigits(text));
  if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, ""));
  const unit = (m[2] || "").toLowerCase();
  return unit === "k" ? n * 1000 : unit.startsWith("la") ? n * 100000 : n;
}

// "3 changes after the first message: budget raised, 1 page added, deadline moved"
export function summarizeChanges(changes) {
  if (!changes.length) return "";
  const parts = [];
  const added = {};
  for (const c of changes) {
    if (c.type === "added") added[c.field] = (added[c.field] || 0) + 1;
    if (c.type === "changed") {
      if (c.field === "budget") {
        const from = amountOf(c.from);
        const to = amountOf(c.to);
        parts.push(from != null && to != null && from !== to ? `budget ${to > from ? "raised" : "lowered"}` : "budget changed");
      } else if (c.field === "deadline") parts.push("deadline moved");
      else parts.push(`${label(c.field).toLowerCase()} changed`);
    }
  }
  for (const [field, n] of Object.entries(added)) {
    if (field === "pages") parts.push(`${n} page${n > 1 ? "s" : ""} added`);
    else if (field === "features") parts.push(`${n} feature${n > 1 ? "s" : ""} added`);
    else parts.push(`${label(field).toLowerCase()} added`);
  }
  const contradictions = changes.filter((c) => c.type === "contradiction").length;
  if (contradictions) parts.push(`${contradictions} contradiction${contradictions > 1 ? "s" : ""}`);
  return `${changes.length} change${changes.length > 1 ? "s" : ""} after the first message: ${parts.join(", ")}`;
}
