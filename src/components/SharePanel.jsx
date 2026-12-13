import { useEffect, useState } from "react";
import QRCode from "qrcode";

// "Send to client" box on the Questions tab: creates the link, shows the QR code,
// copy / WhatsApp / open-in-new-tab buttons, and each answer as it arrives.
export default function SharePanel({ share, questions, title, link }) {
  const [qr, setQr] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!share?.clientUrl) return setQr(null);
    QRCode.toDataURL(share.clientUrl, { width: 320, margin: 1 }).then(setQr).catch(() => setQr(null));
  }, [share?.clientUrl]);

  const send = () => link.create({ title, language: "en", questions });

  // The link keeps the questions as they were when shared.
  const changed =
    share &&
    (share.questions.length !== questions.length || share.questions.some((q, i) => q.question !== questions[i]?.question));

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(share.clientUrl);
    } catch {
      window.prompt("Copy this link:", share.clientUrl);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!share) {
    return (
      <div className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-4">
        <h3 className="mb-1 text-sm font-semibold text-slate-800">Send these questions to your client</h3>
        <p className="mb-3 text-sm text-slate-600">
          They answer on their phone, no login needed. Each answer is checked by the same rules, and your brief fills in live.
        </p>
        <button
          type="button"
          onClick={send}
          disabled={link.creating || !questions.length}
          className="min-h-11 rounded-md bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:bg-slate-300"
        >
          {link.creating ? "Creating link…" : "Send to client"}
        </button>
        {link.createError && (
          <p role="alert" className="mt-2 text-sm text-red-700">{link.createError}</p>
        )}
      </div>
    );
  }

  const { progress, live, status } = link;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    `Hi! I have a few quick questions about ${share.title || "your project"} so I can give you an exact quote and timeline. Please answer here: ${share.clientUrl}`,
  )}`;
  const open = !live.closed && !live.expired;

  return (
    <div className="mt-6 rounded-md border border-green-300 bg-green-50/40 p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-800">Client link</h3>
        <span className="text-xs text-slate-500">Expires {new Date(share.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row">
        {qr && (
          <img src={qr} alt="QR code for the client link" width={140} height={140} className="h-36 w-36 shrink-0 self-center rounded border border-slate-200 bg-white p-1 sm:self-start" />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <input
            readOnly
            value={share.clientUrl}
            aria-label="Client link"
            onFocus={(e) => e.target.select()}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-700"
          />
          <div className="flex flex-wrap gap-2">
            <a
              href={share.clientUrl}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-10 items-center rounded-md bg-slate-800 px-3 text-sm font-medium text-white hover:bg-slate-700"
            >
              Open client view in new tab ↗
            </a>
            <button type="button" onClick={copyLink} className="min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {copied ? "Copied!" : "Copy link"}
            </button>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-10 items-center rounded-md border border-green-600 bg-white px-3 text-sm font-medium text-green-800 hover:bg-green-50"
            >
              Share on WhatsApp
            </a>
          </div>
          <p className="text-xs text-slate-500">Tip: open the client view in a new tab, answer a question, and watch this brief update.</p>
        </div>
      </div>

      <div className="mt-4 border-t border-green-200 pt-3">
        <p className="text-sm font-semibold text-slate-800" aria-live="polite">
          Client answered {progress.answered} of {progress.total} · {progress.confirmed} confirmed
        </p>
        <p className="text-xs text-slate-500">
          {status}
          {live.error && open ? ` · ${live.error}` : ""}
          {" · "}
          <button type="button" onClick={link.refresh} className="underline hover:text-slate-700">Check now</button>
        </p>

        <ul className="mt-3 space-y-2">
          {share.questions.map((q, i) => {
            const a = live.answers[q.qid];
            return (
              <li key={q.qid} className="rounded border border-slate-200 bg-white p-2 text-sm">
                <p className="text-slate-600">{i + 1}. {q.question}</p>
                {a?.text ? (
                  <p className="mt-1">
                    <span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-medium ${a.status === "Confirmed" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                      {a.status}
                    </span>
                    <span className="text-slate-900">"{a.text}"</span>
                    {a.status !== "Confirmed" && <span className="block text-xs text-amber-800">{a.reason}</span>}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">Waiting for an answer</p>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-3 flex flex-wrap gap-2">
          {changed && (
            <button type="button" onClick={send} disabled={link.creating} className="min-h-10 rounded-md border border-amber-400 bg-amber-50 px-3 text-sm font-medium text-amber-900">
              Questions changed since you shared. Share a new link
            </button>
          )}
          {open && (
            <button type="button" onClick={link.close} className="min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50">
              Stop accepting answers
            </button>
          )}
          {!open && (
            <button type="button" onClick={send} disabled={link.creating} className="min-h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50">
              Create a new link
            </button>
          )}
        </div>
        {link.createError && <p role="alert" className="mt-2 text-sm text-red-700">{link.createError}</p>}
      </div>
    </div>
  );
}
