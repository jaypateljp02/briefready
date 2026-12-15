// The page the client opens from the link (/?c=<id>). Mobile-first, no login.
// The client sees only the project title and the questions, never the original request.
import { useEffect, useRef, useState } from "react";
import { t } from "../core/i18n.js";
import { MAX_ANSWER_CHARS } from "../core/answers.js";

// A request that takes longer than this is stopped, and the client gets "Try again".
const TIMEOUT_MS = 15000;

// Answers save themselves: AUTOSAVE_MS after the client stops typing, or when they leave
// the box. Never on every keystroke, and never twice for the same text, so a client
// answering all questions stays far below the rate limit (30 saves a minute).
export const AUTOSAVE_MS = 10000;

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
  const [sentAll, setSentAll] = useState(false); // "Send all answers" was pressed
  const [sending, setSending] = useState(false); // "Send all answers" is running
  const pending = useRef({}); // qid -> promise of the latest save, so "Send all" can wait for it
  const draftsRef = useRef({}); // latest drafts, for timers and the page-hide flush
  const lastSent = useRef({}); // qid -> text already sent (or being sent)
  const seq = useRef({}); // qid -> number of the newest save, so a late older reply is ignored
  const timers = useRef({}); // qid -> pending autosave timer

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
        const initial = Object.fromEntries(body.questions.map((q) => [q.qid, body.answers?.[q.qid]?.text || ""]));
        setDrafts(initial);
        draftsRef.current = initial;
        lastSent.current = { ...initial };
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

  // Saves one answer if it changed and is not empty. keepalive lets it finish
  // even if the page is closing (phone users often just switch apps).
  // Returns a promise that settles when the save (or one already running) is done.
  const save = (qid, opts) => {
    clearTimeout(timers.current[qid]);
    delete timers.current[qid];
    const text = (draftsRef.current[qid] || "").trim();
    if (!text || text === lastSent.current[qid]) return pending.current[qid];
    lastSent.current[qid] = text;
    pending.current[qid] = send(qid, text, opts);
    return pending.current[qid];
  };

  const send = async (qid, text, { keepalive = false } = {}) => {
    const n = (seq.current[qid] || 0) + 1;
    seq.current[qid] = n;
    setSaving((s) => ({ ...s, [qid]: true }));
    setSaveError((e) => ({ ...e, [qid]: null }));
    try {
      const res = await fetchWithTimeout("/api/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, qid, text }),
        keepalive,
      });
      if (seq.current[qid] !== n) return; // a newer version of this answer is on its way
      if (res.status === 404) return setState("expired");
      if (res.status === 409) return setData((d) => ({ ...d, closed: true }));
      if (!res.ok) throw new Error();
      const saved = await res.json();
      setData((d) => ({ ...d, answers: { ...d.answers, [qid]: saved } }));
    } catch {
      if (seq.current[qid] !== n) return;
      lastSent.current[qid] = undefined; // not saved: allow the next pause or blur to try again
      setSaveError((e) => ({ ...e, [qid]: t(lang, "client.error.save") }));
    } finally {
      if (seq.current[qid] === n) setSaving((s) => ({ ...s, [qid]: false }));
    }
  };

  const edit = (qid, value) => {
    draftsRef.current = { ...draftsRef.current, [qid]: value };
    setDrafts(draftsRef.current);
    setSentAll(false);
    clearTimeout(timers.current[qid]);
    timers.current[qid] = setTimeout(() => save(qid), AUTOSAVE_MS);
  };

  const sendAll = async () => {
    setSending(true);
    await Promise.all(data.questions.map((q) => save(q.qid)));
    setSending(false);
    setSentAll(true);
  };

  // Leaving the page or switching apps: send any answer still waiting for its pause.
  // "save" is recreated on every render, so keep the newest one for the listener.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const flush = () => {
      if (!document.hidden) return;
      for (const qid of Object.keys(timers.current)) saveRef.current(qid, { keepalive: true });
    };
    const all = timers.current;
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", flush);
      for (const timer of Object.values(all)) clearTimeout(timer);
    };
  }, []);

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
                onChange={(e) => edit(q.qid, e.target.value)}
                onBlur={() => save(q.qid)}
                placeholder={t(lang, "client.placeholder")}
                className="mt-2 w-full rounded-md border border-slate-300 p-3 text-base focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 disabled:bg-slate-50"
              />
              {draft.length > MAX_ANSWER_CHARS - 50 && (
                <p className="text-right text-xs text-slate-500">{draft.length} / {MAX_ANSWER_CHARS}</p>
              )}
              <div className="mt-2 min-h-6" aria-live="polite">
                {saving[q.qid] ? (
                  <span className="text-sm text-slate-500">{t(lang, "client.checking")}</span>
                ) : (
                  <Feedback saved={saved} stale={changed} lang={lang} />
                )}
              </div>
              {saveError[q.qid] && <p role="alert" className="mt-2 text-sm text-red-700">{saveError[q.qid]}</p>}
            </li>
          );
        })}
      </ol>

      {!data.closed && (
        <div className="mt-6">
          <button
            type="button"
            onClick={sendAll}
            disabled={sending}
            className="min-h-12 w-full rounded-md bg-slate-900 px-5 text-base font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400"
          >
            {t(lang, "client.sendAll")}
          </button>
          {sentAll && (
            <p role="status" className="mt-3 rounded-md border border-green-200 bg-green-50 p-3 text-green-800">
              {done === total ? t(lang, "client.allDone") : t(lang, "client.sentSome", { left: total - done })}
            </p>
          )}
        </div>
      )}

      <p className="mt-6 text-sm text-slate-500">{t(lang, "client.privacy")}</p>
    </Shell>
  );
}

// Result of the check for one saved answer (hidden while the client is editing it again).
function Feedback({ saved, stale, lang }) {
  if (!saved || stale) return null;
  if (saved.status === "Confirmed") {
    return <span className="font-medium text-green-700">✓ {t(lang, "client.ok")}</span>;
  }
  return (
    <span className="text-sm text-amber-800">
      <span className="font-medium">{t(lang, "client.more")}</span>{" "}
      {t(lang, `reason.${saved.code}`, { term: saved.term })}
    </span>
  );
}

function Shell({ children, lang }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-6 sm:py-10">
      {children}
      <p className="mt-8 text-center text-xs text-slate-500">{t(lang, "client.footer")}</p>
    </main>
  );
}
