// The page the client opens from the link (/?c=<id>). Mobile-first, no login.
// The client sees only the project title and the questions, never the original request.
import { useEffect, useState } from "react";
import { t } from "../core/i18n.js";
import { MAX_ANSWER_CHARS } from "../core/answers.js";

// A request that takes longer than this is stopped, and the client gets "Try again".
const TIMEOUT_MS = 15000;

// fetch() with a time limit, so a stalled network never leaves the page waiting forever.
async function fetchWithTimeout(url, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export default function ClientPage({ id }) {
  const [state, setState] = useState("loading"); // loading | ready | expired | error
  const [data, setData] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState({});
  const [saveError, setSaveError] = useState({});
  const [attempt, setAttempt] = useState(0); // "Try again" bumps this to reload

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchWithTimeout(`/api/brief?id=${encodeURIComponent(id)}`);
        if (cancelled) return;
        if (res.status === 404) return setState("expired");
        if (!res.ok) return setState("error");
        const body = await res.json();
        if (cancelled) return;
        setData(body);
        setDrafts(Object.fromEntries(body.questions.map((q) => [q.qid, body.answers?.[q.qid]?.text || ""])));
        setState("ready");
        document.title = t(body.language, "client.title", { title: body.title });
        document.documentElement.lang = body.language || "en";
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => { cancelled = true; };
  }, [id, attempt]);

  const retry = () => {
    setState("loading");
    setAttempt((n) => n + 1);
  };

  const lang = data?.language || "en";

  const save = async (qid) => {
    const text = (drafts[qid] || "").trim();
    if (!text) return;
    setSaving((s) => ({ ...s, [qid]: true }));
    setSaveError((e) => ({ ...e, [qid]: null }));
    try {
      const res = await fetchWithTimeout("/api/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, qid, text }),
      });
      if (res.status === 404) return setState("expired");
      if (res.status === 409) return setData((d) => ({ ...d, closed: true }));
      if (!res.ok) throw new Error();
      const saved = await res.json();
      setData((d) => ({ ...d, answers: { ...d.answers, [qid]: saved } }));
    } catch {
      setSaveError((e) => ({ ...e, [qid]: t(lang, "client.error.save") }));
    } finally {
      setSaving((s) => ({ ...s, [qid]: false }));
    }
  };

  if (state === "loading") {
    return <Shell lang={lang}><p className="text-slate-500" aria-live="polite">{t(lang, "client.loading")}</p></Shell>;
  }
  if (state === "expired") {
    return (
      <Shell lang={lang}>
        <h1 className="text-xl font-bold text-slate-900">{t(lang, "client.expired.title")}</h1>
        <p className="mt-2 text-slate-600">{t(lang, "client.expired.body")}</p>
      </Shell>
    );
  }
  if (state === "error") {
    return (
      <Shell lang={lang}>
        <p role="alert" className="text-red-700">{t(lang, "client.error.load")}</p>
        <button
          type="button"
          onClick={retry}
          className="mt-4 min-h-11 rounded-md bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800"
        >
          {t(lang, "client.retry")}
        </button>
      </Shell>
    );
  }

  const answers = data.answers || {};
  const done = data.questions.filter((q) => answers[q.qid]).length;
  const total = data.questions.length;

  return (
    <Shell lang={lang}>
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{t(lang, "client.title", { title: data.title })}</h1>
      <p className="mt-2 text-slate-600">{t(lang, "client.intro")}</p>
      <p className="mt-3 text-sm font-medium text-slate-700" aria-live="polite">
        {done === total ? t(lang, "client.allDone") : t(lang, "client.progress", { done, total })}
      </p>

      {data.closed && (
        <div role="status" className="mt-4 rounded-md border border-slate-300 bg-slate-50 p-3 text-sm text-slate-700">
          {t(lang, "client.closed")}
        </div>
      )}

      <ol className="mt-5 space-y-4">
        {data.questions.map((q, idx) => {
          const saved = answers[q.qid];
          const draft = drafts[q.qid] || "";
          const changed = draft.trim() !== (saved?.text || "");
          const inputId = `answer-${q.qid}`;
          return (
            <li key={q.qid} className="rounded-lg border border-slate-200 p-4 shadow-sm">
              <label htmlFor={inputId} className="block font-medium text-slate-900">
                {idx + 1}. {q.question}
              </label>
              <textarea
                id={inputId}
                value={draft}
                maxLength={MAX_ANSWER_CHARS}
                disabled={data.closed}
                rows={2}
                onChange={(e) => setDrafts((d) => ({ ...d, [q.qid]: e.target.value }))}
                placeholder={t(lang, "client.placeholder")}
                className="mt-2 w-full rounded-md border border-slate-300 p-3 text-base focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 disabled:bg-slate-50"
              />
              {draft.length > MAX_ANSWER_CHARS - 50 && (
                <p className="text-right text-xs text-slate-400">{draft.length} / {MAX_ANSWER_CHARS}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {!data.closed && (!saved || changed) && (
                  <button
                    type="button"
                    onClick={() => save(q.qid)}
                    disabled={!draft.trim() || !changed || saving[q.qid]}
                    className="min-h-11 rounded-md bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {saving[q.qid] ? t(lang, "client.saving") : saved ? t(lang, "client.update") : t(lang, "client.save")}
                  </button>
                )}
                <Feedback saved={saved} stale={changed} lang={lang} />
              </div>
              {saveError[q.qid] && <p role="alert" className="mt-2 text-sm text-red-700">{saveError[q.qid]}</p>}
            </li>
          );
        })}
      </ol>

      <p className="mt-6 text-sm text-slate-500">{t(lang, "client.privacy")}</p>
    </Shell>
  );
}

// Result of the check for one saved answer (hidden while the client is editing it again).
function Feedback({ saved, stale, lang }) {
  if (!saved || stale) return null;
  if (saved.status === "Confirmed") {
    return <span aria-live="polite" className="font-medium text-green-700">✓ {t(lang, "client.ok")}</span>;
  }
  return (
    <span aria-live="polite" className="text-sm text-amber-800">
      <span className="font-medium">{t(lang, "client.more")}</span>{" "}
      {t(lang, `reason.${saved.code}`, { term: saved.term })}
    </span>
  );
}

function Shell({ children, lang }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-6 sm:py-10">
      {children}
      <p className="mt-8 text-center text-xs text-slate-400">{t(lang, "client.footer")}</p>
    </main>
  );
}
