// All text shown on the client answer page, plus the reasons the answer verifier gives.
// English only for now. Hindi ("hi") and Marathi ("mr") get added here on Day 3:
// copy the "en" block and translate the values. Keep the {placeholders} unchanged.

export const LANGUAGES = [{ id: "en", name: "English" }];

const STRINGS = {
  en: {
    // Client page
    pageTitle: "Questions about your project: {title}",
    pageTitleGeneric: "Questions about your project",
    intro: "Please answer what you can. Short, specific answers help most (dates, amounts, page names).",
    answerLabel: "Your answer to question {n}",
    placeholder: "Type your answer",
    save: "Save",
    saving: "Saving…",
    saved: "Saved",
    clear: "Clear, thank you",
    moreSpecific: "Could you be more specific?",
    progress: "{answered} of {total} answered",
    allDone: "All questions answered. Thank you! You can still change an answer.",
    privacy: "Your answers are shared only with the person who sent this link and are deleted automatically after 7 days.",
    loading: "Loading questions…",
    expiredTitle: "This link has expired",
    expiredText: "The link is no longer valid. Answers are deleted after 7 days. Please ask the sender for a new link.",
    closedNote: "The sender has closed this form. Answers can no longer be changed.",
    errorLoad: "Could not load the questions. Please check your connection and try again.",
    errorSave: "Could not save. Please try again.",
    tooLong: "Please keep the answer under {max} characters.",
    retry: "Try again",
    poweredBy: "Sent with BriefReady",

    // Answer verifier reasons
    ok_date: "Has a specific date or time frame.",
    ok_amount: "Has a specific amount.",
    ok_pages: "Names the pages or how many.",
    ok_link: "Includes a reference link.",
    ok_detail: "Clear and specific.",
    no_answer: "No clear answer yet.",
    vague_prefix: "\"{term}\" can mean different things.",
    need_date: "Could you give an exact date? e.g. 20 January",
    need_amount: "Could you give an amount or range? e.g. ₹30,000–40,000",
    need_pages: "Could you list the pages or say how many? e.g. Home, Menu, Contact",
    need_detail: "Could you add a little more detail?",
  },
};

// t("en", "progress", { answered: 2, total: 5 }) -> "2 of 5 answered"
// Unknown languages fall back to English, unknown keys return the key itself.
export function t(lang, key, vars = {}) {
  const table = STRINGS[lang] || STRINGS.en;
  const raw = table[key] ?? STRINGS.en[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

export function isLanguage(lang) {
  return LANGUAGES.some((l) => l.id === lang);
}
