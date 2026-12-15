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

// ---------- Hindi / Marathi / Hinglish answers (reviewed by Jay, 15 Dec 2026) ----------
export const INDIAN_ANSWER_WORDS = {
  months: {
    hindi: ["जनवरी", "फ़रवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "सितम्बर", "अक्टूबर", "नवंबर", "नवम्बर", "दिसंबर", "दिसम्बर"],
    marathi: ["जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून", "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"],
  },
  numberWords: {
    hinglish: ["ek", "do", "teen", "char", "paanch", "panch", "das"],
    hindi: ["एक", "दो", "तीन", "चार", "पाँच", "पांच", "दस"],
    marathi: ["एक", "दोन", "तीन", "चार", "पाच", "दहा"],
  },
  timeUnits: {
    hinglish: ["din", "hafte", "hafta", "mahine", "mahina"],
    hindi: ["दिन", "हफ़्ते", "हफ्ते", "हफ़्ता", "हफ्ता", "सप्ताह", "महीने", "महीना"],
    marathi: ["दिवस", "दिवसांत", "दिवसात", "आठवडे", "आठवड्यात", "आठवडा", "महिने", "महिन्यात", "महिना"],
  },
  amountWords: {
    hinglish: ["hazaar", "hazar", "lakh", "rupaye", "rupay"],
    hindi: ["हज़ार", "हजार", "लाख", "रुपये", "रुपए"],
    marathi: ["हजार", "लाख", "रुपये"],
  },
  pageWords: {
    hindi: ["पेज", "पेजेस", "पन्ने", "स्क्रीन"],
    marathi: ["पेज", "पेजेस", "पानं", "स्क्रीन"],
  },
  pageNames: {
    hindi: ["होम", "मेनू", "संपर्क", "गैलरी", "हमारे बारे में"],
    marathi: ["होम", "मेनू", "संपर्क", "गॅलरी", "आमच्याबद्दल"],
  },
  nonAnswers: {
    hinglish: ["pata nahi", "pata nhi", "malum nahi", "kuch bhi", "kuchh bhi", "aap dekh lo"],
    hindi: ["पता नहीं", "मालूम नहीं", "कुछ भी", "आप देख लीजिए"],
    marathi: ["माहीत नाही", "माहिती नाही", "काहीही", "तुम्ही ठरवा"],
  },
};

const all = (group) => [...new Set(Object.values(group).flat())];
// Whole word in any script (\b only understands English letters).
const word = (list) => `(?<![\\p{L}\\p{M}])(?:${list.join("|")})(?![\\p{L}\\p{M}])`;
const IN_MONTHS = all(INDIAN_ANSWER_WORDS.months);
const IN_NUMBERS = all(INDIAN_ANSWER_WORDS.numberWords);

DATE_PATTERNS.push(
  new RegExp(`\\d{1,2}\\s*${word(IN_MONTHS)}`, "iu"), // 20 जनवरी, 20 जानेवारी
  new RegExp(`${word(IN_MONTHS)}\\s*\\d{1,2}(?!\\d)`, "iu"), // जनवरी 20
  new RegExp(`(?:\\d+|${word(IN_NUMBERS)})\\s*${word(all(INDIAN_ANSWER_WORDS.timeUnits))}`, "iu"), // 3 हफ़्ते, do hafte
);
AMOUNT_PATTERNS.push(new RegExp(`\\d[\\d,.]*\\s*${word(all(INDIAN_ANSWER_WORDS.amountWords))}`, "iu")); // 15 हज़ार
const IN_PAGE_COUNT = new RegExp(`(?:\\d+|${word(IN_NUMBERS)})\\s*${word(all(INDIAN_ANSWER_WORDS.pageWords))}`, "iu");
const IN_PAGE_NAMES = new RegExp(word(all(INDIAN_ANSWER_WORDS.pageNames)), "iu");
for (const w of all(INDIAN_ANSWER_WORDS.nonAnswers)) NON_ANSWERS.add(w.toLowerCase());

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
// language (optional): the language the questions were sent in, for language-specific words.
// Returns { status: "Confirmed" | "Unclear", code, reason, term? }.
export function verifyAnswer(field, text, language) {
  // Devanagari digits become 0-9 for the checks below ("२० जनवरी", "₹१५,०००").
  const answer = toAsciiDigits(String(text ?? "").slice(0, MAX_ANSWER_CHARS).trim());
  const plain = answer.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  if (NON_ANSWERS.has(plain)) return result("Unclear", "no_answer");

  const vague = findVagueTerms(answer, language);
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
    if (PAGE_COUNT.test(answer) || PAGE_NAMES.test(answer) || IN_PAGE_COUNT.test(answer) || IN_PAGE_NAMES.test(answer)) return result("Confirmed", "ok");
    return vague.length ? vagueResult() : result("Unclear", "need_pages");
  }

  // Every other field: a vague word is resolved only by a reference link
  // ("modern, like stripe.com"); otherwise the answer needs 3+ meaningful words.
  if (vague.length && !LINK.test(answer)) return vagueResult();
  if (LINK.test(answer) || meaningfulWords(answer).length >= 3) return result("Confirmed", "ok");
  return result("Unclear", "too_short");
}
