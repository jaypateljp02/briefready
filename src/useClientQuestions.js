// The client questions in the chosen client language, for the preview and the link.
// English needs no work. Hindi/Marathi use the reviewed templates where possible and
// one /api/translate call for the rest (see core/questionLang.js for the checks).
import { useEffect, useState } from "react";
import { questionsInLanguage } from "./core/questionLang.js";

// Longer than the server's 20 s Gemini budget, so a slow but successful answer is not cut off.
const TRANSLATE_TIMEOUT_MS = 25000;

export async function translateViaApi(texts, lang) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TRANSLATE_TIMEOUT_MS);
  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang, texts }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`translate ${res.status}`);
    const body = await res.json();
    return body.texts;
  } finally {
    clearTimeout(timer);
  }
}

export function useClientQuestions(questions, lang) {
  const [state, setState] = useState({ key: null, list: null });
  const key = JSON.stringify([lang, questions.map((q) => [q.question, q.field, q.source || ""])]);

  useEffect(() => {
    let cancelled = false;
    // English is instant; otherwise wait until the freelancer stops typing.
    const timer = setTimeout(async () => {
      const list = await questionsInLanguage(questions, lang, translateViaApi);
      if (!cancelled) setState({ key, list });
    }, lang === "en" ? 0 : 600);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const ready = state.key === key;
  return { list: ready ? state.list : null, loading: !ready };
}
