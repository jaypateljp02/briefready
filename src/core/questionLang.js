// Puts the client questions into the client's language (English, Hindi or Marathi).
//
// 1. Questions built from a template (a brief field, a vague word, a contradiction)
//    use the hand-written, reviewed translations in i18n.js. No AI.
// 2. Other questions (written by the AI or edited by the freelancer) are translated
//    by one AI call (/api/translate). Code then checks every "quoted" word of the
//    original is still there unchanged; if not, or if the call fails, the template
//    question for that field is used instead.

import { templateQuestion, CONTRADICTION_QUESTION } from "./i18n.js";

const QUOTED = /["“]([^"”]+)["”]/g;

// The words in quotes: the client's own words, which must survive translation unchanged.
export function quotedWords(text) {
  return [...String(text).matchAll(QUOTED)].map((m) => m[1].trim()).filter(Boolean);
}

// Removes quote marks the AI added around words that were not quoted in the original
// (e.g. "budget"), keeping the words themselves. Quotes from the original stay.
export function dropAddedQuotes(original, translated) {
  const keep = new Set(quotedWords(original));
  return translated.replace(QUOTED, (m, inner) => (keep.has(inner.trim()) ? m : inner));
}

// A translation is accepted only if it is a non-empty string, is in Devanagari,
// and keeps every quoted word of the original.
export function acceptTranslation(original, translated) {
  if (typeof translated !== "string" || !translated.trim() || translated.length > 600) return false;
  if (!/[ऀ-ॿ]/.test(translated)) return false;
  return quotedWords(original).every((w) => translated.includes(w));
}

// The hand-written version of a question, or null if it needs the AI.
export function localQuestion(q, lang) {
  if (q.source === "template") return templateQuestion(lang, q.field);
  if (q.source === "vague" && q.term) return templateQuestion(lang, q.field, q.term);
  if (q.source === "contradiction") {
    return (CONTRADICTION_QUESTION[lang] || CONTRADICTION_QUESTION.en).replace("{before}", q.before).replace("{after}", q.after);
  }
  return null;
}

// translate(texts, lang) -> Promise<string[]>  (the /api/translate call; may throw)
// Returns [{ ...q, text, via }] where via is "original" | "template" | "ai" | "fallback".
export async function questionsInLanguage(questions, lang, translate) {
  if (lang === "en") return questions.map((q) => ({ ...q, text: q.question, via: "original" }));
  const out = questions.map((q) => {
    const local = localQuestion(q, lang);
    return local ? { ...q, text: local, via: "template" } : { ...q, text: null, via: null };
  });
  const need = out.map((q, i) => (q.text ? null : i)).filter((i) => i !== null);
  let translated = [];
  if (need.length) {
    try {
      translated = await translate(need.map((i) => out[i].question), lang);
    } catch {
      translated = [];
    }
  }
  need.forEach((i, k) => {
    const t = Array.isArray(translated) ? translated[k] : null;
    const tidy = typeof t === "string" ? dropAddedQuotes(out[i].question, t.trim()) : t;
    out[i] = acceptTranslation(out[i].question, tidy)
      ? { ...out[i], text: tidy, via: "ai" }
      : { ...out[i], text: templateQuestion(lang, out[i].field), via: "fallback" };
  });
  return out;
}
