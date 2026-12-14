// Detects the language of a request with fixed rules (no AI):
// how much of the text is in Devanagari script, plus lists of common words.
//
// detectLanguage(text) -> "en" | "hi" | "mr" | "hinglish"

// Common words that are frequent in one language and rare in the other.
const MARATHI_MARKERS = ["आहे", "आहेत", "पाहिजे", "करायचं", "करायचे", "लवकर", "आणि", "आम्हाला", "मला", "हवं", "हवे", "नाही", "आमच्या", "आमचा", "कसं", "काय"];
const HINDI_MARKERS = ["है", "हैं", "चाहिए", "करना", "और", "हमें", "मुझे", "के", "की", "का", "नहीं", "लिए", "हम", "क्या", "जल्दी"];
// Hindi written in Roman letters.
const HINGLISH_MARKERS = ["hai", "hain", "chahiye", "chaiye", "karna", "karo", "bhai", "mujhe", "humein", "hume", "hamein", "jaldi", "accha", "acha",
  "kya", "nahi", "nahin", "aur", "liye", "bhi", "toh", "wala", "wali", "sasta", "thoda", "kuch", "kar", "dena", "chahte", "yaar", "ji"];

export const LANGUAGE_NAMES = { en: "English", hi: "Hindi", mr: "Marathi", hinglish: "Hinglish" };

function countWords(words, markers) {
  const set = new Set(markers);
  return words.filter((w) => set.has(w)).length;
}

export function detectLanguage(text) {
  const s = String(text || "");
  const letters = (s.match(/\p{L}/gu) || []).length;
  if (!letters) return "en";
  const devanagari = (s.match(/[ऀ-ॿ]/gu) || []).filter((c) => /\p{L}/u.test(c)).length;
  const words = s.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];

  const mr = countWords(words, MARATHI_MARKERS);
  const hi = countWords(words, HINDI_MARKERS);
  const roman = countWords(words, HINGLISH_MARKERS);

  // Mostly Devanagari: Hindi or Marathi, decided by which marker words appear more.
  if (devanagari / letters >= 0.5) return mr > hi ? "mr" : "hi";
  // Roman letters with Hindi words (or some Hindi in Devanagari mixed in): Hinglish.
  if (roman >= 2 || (devanagari > 0 && roman >= 1) || (devanagari > 0 && hi > mr)) return "hinglish";
  if (devanagari > 0 && mr > hi) return "mr";
  return "en";
}
