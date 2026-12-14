// All text shown on the client answer page, plus the reasons verifyAnswer gives.
// English only for now; Hindi ("hi") and Marathi ("mr") are added in Improvement 3.
// t(lang, key, vars) falls back to English when a language or key is missing.

export const LANGUAGES = ["en"];

const STRINGS = {
  en: {
    "client.title": "Questions about your project: {title}",
    "client.intro": "Please answer as clearly as you can. Each answer is checked as soon as you save it.",
    "client.placeholder": "Type your answer",
    "client.save": "Save",
    "client.update": "Update answer",
    "client.saving": "Saving…",
    "client.ok": "Clear, thank you",
    "client.more": "Could you be more specific?",
    "client.progress": "{done} of {total} answered",
    "client.allDone": "All done, thank you! You can close this page. You can still change an answer.",
    "client.privacy": "Your answers are shared only with the person who sent this link and are deleted automatically after 7 days.",
    "client.loading": "Loading questions…",
    "client.expired.title": "This link has expired",
    "client.expired.body": "Links work for 7 days. Please ask the person who sent it for a new one.",
    "client.closed": "The sender has closed this link, so answers can no longer be changed.",
    "client.error.load": "The questions did not load. Your connection may be slow. Please try again.",
    "client.retry": "Try again",
    "client.error.save": "Could not save. Please check your connection and try again.",
    "client.tooLong": "Please keep your answer under {max} characters.",
    "client.footer": "Made with BriefReady",

    "reason.ok": "Clear answer.",
    "reason.no_answer": "No clear answer yet.",
    "reason.vague": "\"{term}\" can mean different things to different people.",
    "reason.need_date": "Please give an exact date, e.g. 20 January.",
    "reason.need_amount": "Please give an amount, e.g. ₹15,000 or ₹10k–₹20k.",
    "reason.need_pages": "Please list the pages or give a number, e.g. Home, Menu, Contact.",
    "reason.too_short": "Please add a little more detail.",
  },
};

export function t(lang, key, vars = {}) {
  const text = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}
