// "Send to client": creates the client link and shows it as a QR code, a copyable
// link and a WhatsApp share button, plus live progress of the client's answers.
import { useEffect, useState } from "react";
import { answerProgress } from "../core/clientAnswers.js";
import { LANGUAGES, LANGUAGE_LABELS } from "../core/i18n.js";

// Where each translated question came from, in words the freelancer understands.
const VIA = {
  template: { label: "reviewed translation", cls: "bg-green-100 text-green-800" },
  ai: { label: "AI translation · client's words checked", cls: "bg-sky-100 text-sky-800" },
  fallback: { label: "standard question (AI translation did not pass the check)", cls: "bg-amber-100 text-amber-800" },
};

function LanguagePicker({ lang, setLang }) {
  return (
    <div role="radiogroup" aria-label="Client's language" className="mt-3 inline-flex overflow-hidden rounded-md border border-slate-300 bg-white text-sm">
      {LANGUAGES.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={lang === l}
          lang={l}
          onClick={() => setLang(l)}
          className={`px-3 py-1.5 ${lang === l ? "bg-slate-800 font-semibold text-white" : "text-slate-700 hover:bg-slate-50"}`}
        >
          {LANGUAGE_LABELS[l]}
        </button>
      ))}
    </div>
  );
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}

export default function SharePanel({ link, questions, lang, setLang, preview, onSend, onClose, onDiscard, busy, error }) {
  const [qr, setQr] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const url = link?.clientUrl;

  useEffect(() => {
    if (!url) return undefined;
    let cancelled = false;
    // Loaded only when a link is shown, so the main page stays small.
    import("qrcode")
      .then(({ default: QRCode }) => QRCode.toDataURL(url, { width: 176, margin: 1 }))
      .then((data) => !cancelled && setQr(data))
      .catch(() => !cancelled && setQr(null));
    return () => { cancelled = true; };
  }, [url]);

  if (!link) {
    const translating = lang !== "en" && preview.loading;
    const copyPreview = async () => {
      await copyText(preview.list.map((q, i) => `${i + 1}. ${q.text}`).join("\n"));
      setCopiedPreview(true);
      setTimeout(() => setCopiedPreview(false), 1500);
    };
    return (
      <div className="mb-5 rounded-md border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm text-slate-700">
          Send these questions to your client as a link. They answer on their phone, each answer is checked by the same
          rules, and the Brief fills in as answers arrive.
        </p>
        <p className="mt-3 text-sm font-medium text-slate-700">Client's language</p>
        <LanguagePicker lang={lang} setLang={setLang} />
        {lang !== "en" && (
          <div className="mt-3 rounded-md border border-slate-200 bg-white p-3" aria-live="polite">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">What your client will see</p>
            {translating ? (
              <p className="mt-2 text-sm text-slate-500">Translating…</p>
            ) : (
              <>
                <ol className="mt-2 space-y-2" lang={lang}>
                  {preview.list.map((q, i) => (
                    <li key={i} className="text-sm">
                      <span className="text-slate-800">{i + 1}. {q.text}</span>
                      <span lang="en" className={`ml-2 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${VIA[q.via].cls}`}>{VIA[q.via].label}</span>
                      <div lang="en" className="ml-4 text-xs text-slate-500">{q.question}</div>
                    </li>
                  ))}
                </ol>
                <button type="button" onClick={copyPreview} className="mt-2 rounded-md border border-slate-300 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50">
                  {copiedPreview ? "Copied!" : `Copy questions in ${LANGUAGE_LABELS[lang]}`}
                </button>
              </>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={onSend}
          disabled={busy || translating || !questions.length}
          className="mt-3 rounded-md bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {busy ? "Creating link…" : translating ? "Translating…" : "Send to client"}
        </button>
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  const p = answerProgress(link.questions, link.answers);
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Hi! Could you answer a few quick questions about the project? It takes 2 minutes: ${url}`)}`;
  const copy = async () => {
    await copyText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="mb-5 rounded-md border border-green-200 bg-green-50/50 p-4">
      {link.expired ? (
        <p className="text-sm text-slate-700">This client link has expired. Send a new one if you still need answers.</p>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row">
          {qr && <img src={qr} alt="QR code for the client link" width={176} height={176} className="self-start rounded border border-slate-200 bg-white" />}
          <div className="min-w-0 flex-1">
            <label htmlFor="client-link" className="text-sm font-medium text-slate-700">
              Client link (works for 7 days){link.language && link.language !== "en" ? ` · in ${LANGUAGE_LABELS[link.language]}` : ""}
            </label>
            <input
              id="client-link"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={copy} className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700">
                {copied ? "Copied!" : "Copy link"}
              </button>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="rounded-md bg-green-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-800">
                Share on WhatsApp
              </a>
              <a href={url} target="_blank" rel="noopener noreferrer" className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Open client view
              </a>
            </div>
            <p className="mt-3 text-sm font-medium text-slate-800" aria-live="polite">
              Client answered {p.answered} of {p.total} · {p.confirmed} confirmed
              {link.closed ? " · link closed" : ""}
            </p>
          </div>
        </div>
      )}

      <ol className="mt-4 space-y-2">
        {link.questions.map((q, i) => {
          const a = link.answers?.[q.qid];
          return (
            <li key={q.qid} className="text-sm">
              <span className="text-slate-700" lang={link.language || "en"}>{i + 1}. {q.question}</span>
              {a ? (
                <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${a.status === "Confirmed" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                  {a.status}
                </span>
              ) : (
                <span className="ml-2 text-xs text-slate-500">waiting</span>
              )}
              {q.original && <div className="ml-4 text-xs text-slate-500">{q.original}</div>}
              {a && <div className="ml-4 text-slate-600">“{a.text}”{a.status !== "Confirmed" ? ` (${a.reason})` : ""}</div>}
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-green-100 pt-3">
        {!link.closed && !link.expired && (
          <button type="button" onClick={onClose} disabled={busy} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
            Stop accepting answers
          </button>
        )}
        <button type="button" onClick={onDiscard} disabled={busy} className="rounded-md px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100">
          Send a new link
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">Editing the questions below does not change a link you already sent.</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
