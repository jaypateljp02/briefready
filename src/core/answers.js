// Answer verifier: decides if a client's answer is Confirmed or Unclear.
// Same idea as the request verifier: fixed rules, no AI. An answer is only
// Confirmed when the code can point at concrete detail (a date, an amount,
// page names, a link, or enough specific words with no vague wording).

import { findVagueTerms } from "./verifier.js";
import { t } from "./i18n.js";

export const MAX_ANSWER_CHARS = 500;

// Whole answers that mean "I don't know".
const NON_ANSWERS = new Set([
  "", "?", "??", "-", "na", "n/a", "idk", "i dont know", "i don t know", "dont know", "don t know",
  "not sure", "no idea", "any", "anything", "whatever", "maybe", "tbd", "later", "same", "ok", "okay",
]);

// "may" is left out on purpose ("it may take time"); it only counts next to a day number, see below.
const MONTHS = "jan|january|feb|february|mar|march|apr|april|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december";
const WEEKDAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun";
const NUMBER_WORDS = "a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|couple of";
const TIME_UNITS = "days?|weeks?|months?|years?|hrs?|hours?";

// "20 January", "Jan 20", "end of March", "20/01/2027", "2027-01-20", "by Friday", "in 3 weeks", "within two months"
const DATE_PATTERNS = [
  new RegExp(`\\b(${MONTHS})\\b`, "i"),
  /\b\d{1,2}(st|nd|rd|th)?\s+may\b|\bmay\s+\d{1,2}\b/i,
  /\b\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?\b/,
  /\b\d{4}-\d{1,2}-\d{1,2}\b/,
  new RegExp(`\\b(${WEEKDAYS})\\b`, "i"),
  new RegExp(`\\b(\\d+|${NUMBER_WORDS})\\s*(${TIME_UNITS})\\b`, "i"),
];

// "₹40,000", "Rs 30000", "$500", "40k", "2 lakh", "30-40k", "fifty thousand", "40000"
const AMOUNT_PATTERNS = [
  /[₹$€£]\s*\d/,
  /\b(rs\.?|inr|usd|rupees?|dollars?)\s*\d/i,
  /\d\s*(rs|inr|usd|rupees?|dollars?)\b/i,
  /\d\s*(k|l|lakh|lakhs|lac|lacs|thousand|crore|cr)\b/i,
  /\b(one|two|three|four|five|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\s+(thousand|lakh|lakhs|lac)\b/i,
  /\b\d{3,}\b/, // a bare number of 100 or more, e.g. "40000"
];

const PAGE_NAMES = [
  "home", "homepage", "about", "about us", "contact", "contact us", "menu", "gallery", "services", "blog",
  "shop", "store", "products", "product", "pricing", "faq", "login", "signup", "dashboard", "portfolio",
  "team", "careers", "booking", "checkout", "cart", "profile", "settings", "testimonials", "reviews", "events",
];
const PAGE_COUNT = new RegExp(`\\b(\\d+|${NUMBER_WORDS}|single|landing)\\s*[- ]?\\s*(pages?|screens?)\\b`, "i");

// A website link or domain, e.g. "like apple.com" or "https://example.in".
const LINK = /\bhttps?:\/\/\S+|\b[\p{L}\p{N}-]+\.(com|in|org|net|io|co|app|dev|design|shop|store|me)\b/iu;

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are", "be", "it", "its",
  "we", "i", "me", "my", "our", "us", "your", "you", "will", "would", "should", "can", "just", "also",
  "please", "need", "want", "it's", "that", "this", "so", "but", "yes", "no", "not", "do", "have", "has",
]);

function normalise(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

function isNonAnswer(text) {
  const key = text.toLowerCase().replace(/[’']/g, " ").replace(/[.!,]+$/g, "").replace(/\s+/g, " ").trim();
  return NON_ANSWERS.has(key);
}

function meaningfulWords(text) {
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  return words.filter((w) => !STOPWORDS.has(w) && (w.length > 1 || /\d/.test(w)));
}

function countPageNames(text) {
  const lower = text.toLowerCase();
  return PAGE_NAMES.filter((p) => new RegExp(`(?<![\\p{L}])${p}(?![\\p{L}])`, "u").test(lower)).length;
}

const has = (patterns, text) => patterns.some((re) => re.test(text));

// field: a brief field id ("deadline", "budget", "pages", ...). text: the client's answer.
// Returns { status: "Confirmed" | "Unclear", code, term, reason }.
// code is a key in i18n.js, so the client page can show the reason in any language.
export function verifyAnswer(field, text, lang = "en") {
  const answer = normalise(text);
  const result = (status, code, term = null) => {
    let reason = t(lang, code);
    if (term && status === "Unclear") reason = `${t(lang, "vague_prefix", { term })} ${reason}`;
    return { status, code, term, reason };
  };

  if (isNonAnswer(answer)) return result("Unclear", "no_answer");

  const vague = findVagueTerms(answer);
  const firstVague = vague[0]?.text || null;

  // Field-specific checks: concrete detail wins even if a vague word is also present,
  // e.g. "ASAP, latest 20 January" is Confirmed because it has a date.
  if (field === "deadline") {
    return has(DATE_PATTERNS, answer) ? result("Confirmed", "ok_date") : result("Unclear", "need_date", firstVague);
  }
  if (field === "budget") {
    return has(AMOUNT_PATTERNS, answer) ? result("Confirmed", "ok_amount") : result("Unclear", "need_amount", firstVague);
  }
  if (field === "pages") {
    const named = countPageNames(answer);
    if (PAGE_COUNT.test(answer) || named >= 2) return result("Confirmed", "ok_pages");
    return result("Unclear", "need_pages", firstVague);
  }
  if (field === "design" && LINK.test(answer)) {
    return result("Confirmed", "ok_link");
  }

  // Every other field: at least 3 meaningful words and no vague wording.
  if (firstVague) return result("Unclear", "need_detail", firstVague);
  if (meaningfulWords(answer).length < 3) return result("Unclear", "need_detail");
  return result("Confirmed", "ok_detail");
}
