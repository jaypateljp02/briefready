const MODES = [
  { id: "single", label: "Single message" },
  { id: "thread", label: "Conversation" },
];

const PLACEHOLDERS = {
  single: "e.g. Need a modern website for my bakery quickly, with a contact form. Budget is tight.",
  thread: "Paste a WhatsApp chat export or an email thread, e.g.\n12/12/26, 10:15 pm - Priya: Need a bakery website, budget ₹10,000\n13/12/26, 9:05 am - Priya: Can we add a Gallery page?",
};

export default function InputPanel({ value, onChange, onSubmit, loading, error, samples, maxChars, mode, onModeChange, onSample, quickTry = [], onQuickTry }) {
  const canSubmit = value.trim().length > 0 && !loading;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold text-slate-900">BriefReady</h1>
      <p className="mt-2 text-slate-600">
        Paste a client request. Get a draft brief that separates what&rsquo;s confirmed from what&rsquo;s unclear or
        missing — without guessing.
      </p>

      <section aria-labelledby="try-title" className="mt-6 rounded-lg border border-green-200 bg-green-50/60 p-4">
        <h2 id="try-title" className="font-semibold text-slate-900">Try it in 1 minute</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Click a sample below. It is reviewed at once: every point is Confirmed (with the client&rsquo;s exact words), Unclear or Missing.</li>
          <li>Open the <b>Questions</b> tab, pick the client&rsquo;s language, click <b>Send to client</b>, then <b>Open client view</b>.</li>
          <li>Answer as the client in the new tab and watch the Brief fill in, live. Vague answers like &ldquo;jaldi&rdquo; stay Unclear.</li>
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          {quickTry.map((q) => (
            <button
              key={q.label}
              type="button"
              disabled={loading}
              onClick={() => onQuickTry(q.sample)}
              className="rounded-md bg-green-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {q.label}
            </button>
          ))}
        </div>
      </section>

      <div role="radiogroup" aria-label="What are you pasting?" className="mt-6 inline-flex rounded-md border border-slate-300 p-0.5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => onModeChange(m.id)}
            className={`rounded px-3 py-1.5 text-sm font-medium ${mode === m.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {mode === "thread" && (
        <p className="mt-2 text-sm text-slate-500">
          Paste a whole WhatsApp or email thread. BriefReady tracks each requirement across messages and shows what was
          added, changed or contradicted later.
        </p>
      )}

      <label htmlFor="request" className="sr-only">
        {mode === "thread" ? "Conversation" : "Client request"}
      </label>
      <textarea
        id="request"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, maxChars))}
        maxLength={maxChars}
        rows={mode === "thread" ? 12 : 8}
        placeholder={PLACEHOLDERS[mode]}
        className="mt-3 w-full rounded-md border border-slate-300 p-3 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500"
      />
      <div className="mt-1 text-right text-xs text-slate-500">
        {value.length} / {maxChars}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {samples.map((sample) => (
          <button
            key={sample.name}
            type="button"
            onClick={() => onSample(sample)}
            className={`rounded-full border px-3 py-1 text-sm hover:bg-slate-50 ${sample.kind === "thread" ? "border-purple-300 text-purple-800" : "border-slate-300 text-slate-600"}`}
          >
            Try: {sample.name}
          </button>
        ))}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Your text is sent to an AI model for analysis and is not stored on our server. Your last review stays only in
        this browser until you click &ldquo;New request&rdquo;. Remove phone numbers, emails or prices you don&rsquo;t
        want to share.
      </p>

      {error && (
        <div role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit}
        className="mt-4 w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {loading ? "Reviewing…" : mode === "thread" ? "Review conversation" : "Review request"}
      </button>
      <p aria-live="polite" className="mt-2 text-sm text-slate-500">
        {loading ? "Reviewing… usually takes 2–5 seconds." : "Usually takes 2–5 seconds."}
      </p>
    </main>
  );
}
