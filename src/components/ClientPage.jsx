import { useEffect, useState } from "react";
import { t } from "../core/i18n.js";
import { MAX_ANSWER_CHARS } from "../core/answers.js";

// The page a client opens from the shared link (/?c=<id>). Mobile-first: one card per question.
// The client only sees the project title and the questions, never the original request.
export default function ClientPage({ id }) {
  const [state, setState] = useState("loading"); // loading | ready | expired | error
  const [brief, setBrief] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState({});
  const [errors, setErrors] = useState({});

  const lang = brief?.language || "en";
  const tr = (key, vars) => t(lang, key, vars);

  const load = async () => {
    setState("loading");
    try {
      const res = await fetch(`/api/brief?id=${encodeURIComponent(id)}`);
      if (res.status === 404) return setState("expired");
      if (!res.ok) return setState("error");
      const data = await res.json();
      setBrief(data);
      setDrafts(Object.fromEntries(data.questions.map((q) => [q.qid, data.answers?.[q.qid]?.text || ""])));
      setState("ready");
      document.title = data.title ? t(data.language, "pageTitle", { title: data.title }) : t(data.language, "pageTitleGeneric");
    } catch {
      setState("error");
    }
  };

  useEffect(() => {
    load();
  }, [id]); // load only depends on id

  const save = async (qid) => {
    const text = (drafts[qid] || "").trim();
    if (text.length > MAX_ANSWER_CHARS) {
      setErrors((e) => ({ ...e, [qid]: tr("tooLong", { max: MAX_ANSWER_CHARS }) }));
      return;
    }
    setSaving((s) => ({ ...s, [qid]: true }));
    setErrors((e) => ({ ...e, [qid]: null }));
    try {
      const res = await fetch("/api/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, qid, text }),
      });
      if (res.status === 404) return setState("expired");
      if (res.status === 409) return setBrief((b) => ({ ...b, closed: true }));
      if (!res.ok) throw new Error();
      const answer = await res.json();
      setBrief((b) => ({ ...b, answers: { ...b.answers, [qid]: answer } }));
    } catch {
      setErrors((e) => ({ ...e, [qid]: tr("errorSave") }));
    } finally {
      setSaving((s) => ({ ...s, [qid]: false }));
    }
  };

  if (state === "loading") {
    return <Shell><p className="text-slate-500" role="status">{tr("loading")}</p></Shell>;
  }
  if (state === "expired") {
    return (
      <Shell>
        <h1 className="mb-2 text-2xl font-bold text-slate-900">{tr("expiredTitle")}</h1>
        <p className="text-slate-600">{tr("expiredText")}</p>
      </Shell>
    );
  }
  if (state === "error") {
    return (
      <Shell>
        <p role="alert" className="mb-4 rounded-md border border-red-300 bg-red-50 p-3 text-red-800">{tr("errorLoad")}</p>
        <button type="button" onClick={load} className="min-h-11 rounded-md bg-slate-800 px-5 text-white">{tr("retry")}</button>
      </Shell>
    );
  }

  const answers = brief.answers || {};
  const answered = brief.questions.filter((q) => answers[q.qid]?.text).length;
  const total = brief.questions.length;

  return (
    <Shell>
      <h1 className="mb-2 text-2xl font-bold leading-tight text-slate-900">{brief.title ? tr("pageTitle", { title: brief.title }) : tr("pageTitleGeneric")}</h1>
      <p className="mb-3 text-slate-600">{tr("intro")}</p>
      <p className="mb-5 text-sm font-medium text-slate-700" aria-live="polite">
        {answered === total ? tr("allDone") : tr("progress", { answered, total })}
      </p>
      {brief.closed && (
        <p role="status" className="mb-4 rounded-md border border-slate-300 bg-slate-50 p-3 text-sm text-slate-700">{tr("closedNote")}</p>
      )}

      <ol className="space-y-4">
        {brief.questions.map((q, i) => {
          const saved = answers[q.qid];
          const draft = drafts[q.qid] || "";
          const dirty = draft.trim() !== (saved?.text || "");
          return (
            <li key={q.qid} className="rounded-lg border border-slate-200 p-4 shadow-sm">
              <label htmlFor={`a-${q.qid}`} className="mb-2 block font-medium text-slate-900">
                <span className="mr-1 text-slate-400">{i + 1}.</span> {q.question}
              </label>
              <textarea
                id={`a-${q.qid}`}
                rows={2}
                value={draft}
                maxLength={MAX_ANSWER_CHARS}
                disabled={brief.closed}
                placeholder={tr("placeholder")}
                aria-label={tr("answerLabel", { n: i + 1 })}
                onChange={(e) => setDrafts((d) => ({ ...d, [q.qid]: e.target.value }))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-base focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 disabled:bg-slate-50"
              />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => save(q.qid)}
                  disabled={brief.closed || saving[q.qid] || !dirty}
                  className="min-h-11 rounded-md bg-slate-800 px-5 font-medium text-white hover:bg-slate-700 disabled:bg-slate-300"
                >
                  {saving[q.qid] ? tr("saving") : saved && !dirty ? tr("saved") : tr("save")}
                </button>
                <div aria-live="polite" className="min-w-0 flex-1 text-sm">
                  {errors[q.qid] && <span className="text-red-700">{errors[q.qid]}</span>}
                  {!errors[q.qid] && saved?.text && !dirty && (
                    saved.status === "Confirmed" ? (
                      <span className="font-medium text-green-700">✓ {tr("clear")}</span>
                    ) : (
                      <span className="text-amber-800">
                        <span aria-hidden="true">! </span>{saved.reason || tr("moreSpecific")}
                      </span>
                    )
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mt-6 text-sm text-slate-500">{tr("privacy")}</p>
      <p className="mt-2 text-xs text-slate-400">{tr("poweredBy")}</p>
    </Shell>
  );
}

function Shell({ children }) {
  return <main className="mx-auto max-w-xl px-4 py-6 sm:py-10">{children}</main>;
}
