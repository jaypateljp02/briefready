// Checks a client's answer to one question. Deterministic: no AI involved.
// The same idea as the main verifier: an answer is Confirmed only when fixed
// rules find a concrete detail (a date, an amount, a page list...). Vague
// answers like "ASAP" or "cheap" stay Unclear, with a reason the client can act on.

import { findVagueTerms, toAsciiDigits } from "./verifier.js";
import { t } from "./i18n.js";

export const MAX_ANSWER_CHARS = 500;

// Answers that say nothing (compared after lower-casing and removing punctuation).
const NON_ANSWERS = new Set([
  "", "dont know", "don t know", "do not know", "not sure", "no idea", "idk", "any", "anything",
  "whatever", "maybe", "tbd", "na", "n a", "none", "no", "yes", "ok", "okay", "same", "later", "you decide",
]);

const NUMBER_WORDS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|a|an|single";
const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

// A deadline needs something you could put in a calendar.
const DATE_PATTERNS = [
  new RegExp(`\\d{1,2}(?:st|nd|rd|th)?\\s*(?:of\\s+)?(?:${MONTH})\\b`, "i"), // 20 January, 3rd of March
  new RegExp(`\\b(?:${MONTH})\\.?\\s*\\d{1,2}(?:st|nd|rd|th)?\\b`, "i"), // January 20, Dec 18th
  new RegExp(`\\b(?:end|mid|middle|start|beginning|early|late)\\s+(?:of\\s+)?(?:${MONTH})\\b`, "i"), // end of January
  /\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/, // 20/01/2027, 20-1
  new RegExp(`\\b(?:\\d+|${NUMBER_WORDS})\\s*(?:days?|weeks?|wks?|months?)\\b`, "i"), // in 3 weeks, in a month
  /\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i, // by Friday
  /\b(?:today|tomorrow|tonight)\b/i,
];

// A budget needs an amount.
const AMOUNT_PATTERNS = [
  /[₹$€£]\s*\d/, // ₹15000, $500
  /\b(?:rs\.?|inr|usd)\s*\d/i, // Rs 15000
  /\d[\d,.]*\s*(?:k|l|lakhs?|lacs?|crores?|cr|rs|rupees|inr|usd|dollars)\b/i, // 50k, 1.5 lakh, 20000 rupees
  /\d[\d,]{2,}/, // any number with 3+ digits: 15000, 1,50,000
];

// Pages: a count ("5 pages") or named pages ("Home, Menu, Contact").
const PAGE_COUNT = new RegExp(`\\b(?:\\d+|${NUMBER_WORDS})[\\s-]*(?:pages?|screens?|pager)\\b`, "i");
const PAGE_NAMES = /\b(?:home|homepage|about|menu|contact|gallery|services?|blog|shop|store|faq|pricing|portfolio|team|login|sign ?up|dashboard|checkout|cart|products?|booking|landing|careers?|testimonials?|reviews?|news|events?)\b/i;

const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|in|org|net|io|co|app|dev)\b/i;

const STOP_WORDS = new Set([
  "a", "an", "the", "i", "we", "you", "it", "is", "are", "am", "to", "of", "and", "or", "for", "will", "be",
  "me", "my", "our", "us", "in", "on", "with", "at", "this", "that", "just", "please", "also", "so", "do", "can",
]);

function meaningfulWords(text) {
  return (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter((w) => !STOP_WORDS.has(w));
}

function result(status, code, vars = {}) {
  return { status, code, ...vars, reason: t("en", `reason.${code}`, vars) };
}

// field: a brief field id (deadline, budget, pages, ...). text: the client's answer.
// Returns { status: "Confirmed" | "Unclear", code, reason, term? }.
export function verifyAnswer(field, text) {
  // Devanagari digits become 0-9 for the checks below ("२० जनवरी", "₹१५,०००").
  const answer = toAsciiDigits(String(text ?? "").slice(0, MAX_ANSWER_CHARS).trim());
  const plain = answer.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  if (NON_ANSWERS.has(plain)) return result("Unclear", "no_answer");

  const vague = findVagueTerms(answer);
  const vagueResult = () => result("Unclear", "vague", { term: vague[0].text });

  if (field === "deadline") {
    if (DATE_PATTERNS.some((re) => re.test(answer))) return result("Confirmed", "ok");
    return vague.length ? vagueResult() : result("Unclear", "need_date");
  }
  if (field === "budget") {
    if (AMOUNT_PATTERNS.some((re) => re.test(answer))) return result("Confirmed", "ok");
    return vague.length ? vagueResult() : result("Unclear", "need_amount");
  }
  if (field === "pages") {
    if (PAGE_COUNT.test(answer) || PAGE_NAMES.test(answer)) return result("Confirmed", "ok");
    return vague.length ? vagueResult() : result("Unclear", "need_pages");
  }

  // Every other field: a vague word is resolved only by a reference link
  // ("modern, like stripe.com"); otherwise the answer needs 3+ meaningful words.
  if (vague.length && !LINK.test(answer)) return vagueResult();
  if (LINK.test(answer) || meaningfulWords(answer).length >= 3) return result("Confirmed", "ok");
  return result("Unclear", "too_short");
}
