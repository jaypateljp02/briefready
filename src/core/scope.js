// Scope-change tracking for conversations. Decided by code, not by the AI.
//
// Input: verified review items that know which message they came from.
// - The starting point is the first message that contains a requirement, plus the
//   messages the same person sent right after it before anyone replied.
// - "Added later": a requirement that first appears in a later message.
// - "Changed": a later message gives a different deadline or budget. The newest
//   value goes in the brief; the older one is kept as history.
// - "Removed": a later message asks to drop something ("drop the Prices page"). Only when
//   its quote has a removal word AND shares a key word with an earlier item of the same
//   field; otherwise it keeps its normal label.
// - "Contradiction": the same requirement once with "no/not" (found by code), or one the
//   AI flags when code finds both quotes in the messages it names. Otherwise ignored.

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

// Words that ask to take something out, in English, Hinglish, Hindi and Marathi.
const REMOVAL = new RegExp(
  "(?:^|[^\\p{L}\\p{M}])(?:remove|removed|drop|delete|cancel|leave out|take out|no longer|not needed|not required|" +
  "don'?t need|do not need|don'?t want|do not want|hata do|hatao|hata dena|nahi chahiye|nahin chahiye|mat dalo|mat daalo|" +
  "हटा दो|हटा दें|हटाना|हटाइए|नहीं चाहिए|ज़रूरत नहीं|जरूरत नहीं|काढून टाका|काढा|नको|गरज नाही)(?=$|[^\\p{L}\\p{M}])",
  "iu",
);
// Words too general to show that two items are about the same thing.
const GENERIC = new Set(["page", "pages", "screen", "screens", "feature", "features", "option", "options", "section", "sections",
  "website", "site", "app", "button", "form", "after", "all", "more", "also", "remove", "drop", "delete", "cancel", "longer",
  "need", "want", "please", "our", "my", "this", "that", "with", "from", "and", "sorry", "max", "just",
  "पेज", "पेजेस", "फीचर", "वेबसाइट", "साइट", "ऐप", "ॲप"]);
function keyWords(text) {
  return new Set(normalizeWithMap(text).norm.split(" ").filter((w) => w.length >= 3 && !FILLER.has(w) && !GENERIC.has(w)));
}
export function isRemoval(laterItem, earlierItem) {
  if (!REMOVAL.test(laterItem.quote || "")) return false;
  const mine = keyWords(`${laterItem.quote} ${laterItem.text}`);
  const theirs = keyWords(`${earlierItem.quote || ""} ${earlierItem.text}`);
  return [...mine].some((w) => theirs.has(w));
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
        const removes = seen.find((s) => s.message < it.message && isRemoval(it, s));
        if (removes) {
          changes.push(mark(it, { type: "removed", field: f.id, message: it.message, to: it.text, quote: it.quote, fromMessage: removes.message, from: removes.text }));
        } else if (it.message > base && !seen.some((s) => same(s.text, it.text))) {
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
    const i = changes.findIndex((c) => c.item === it && (c.type === "added" || c.type === "removed"));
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
    if (c.type === "removed") parts.push(c.field === "pages" ? "1 page removed" : c.field === "features" ? "1 feature removed" : `${label(c.field).toLowerCase()}: 1 item removed`);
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
