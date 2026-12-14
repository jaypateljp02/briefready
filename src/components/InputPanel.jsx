export default function InputPanel({ value, onChange, onSubmit, loading, error, samples, maxChars }) {
  const canSubmit = value.trim().length > 0 && !loading;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold text-slate-900">BriefReady</h1>
      <p className="mt-2 text-slate-600">
        Paste a client request. Get a draft brief that separates what&rsquo;s confirmed from what&rsquo;s unclear or
        missing — without guessing.
      </p>

      <label htmlFor="request" className="sr-only">
        Client request
      </label>
      <textarea
        id="request"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, maxChars))}
        maxLength={maxChars}
        rows={8}
        placeholder="e.g. Need a modern website for my bakery quickly, with a contact form. Budget is tight."
        className="mt-6 w-full rounded-md border border-slate-300 p-3 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500"
      />
      <div className="mt-1 text-right text-xs text-slate-400">
        {value.length} / {maxChars}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {samples.map((sample) => (
          <button
            key={sample.name}
            type="button"
            onClick={() => onChange(sample.text)}
            className="rounded-full border border-slate-300 px-3 py-1 text-sm text-slate-600 hover:bg-slate-50"
          >
            Try: {sample.name}
          </button>
        ))}
      </div>

      <p className="mt-4 text-xs text-slate-400">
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
        {loading ? "Reviewing…" : "Review request"}
      </button>
      <p aria-live="polite" className="mt-2 text-sm text-slate-500">
        {loading ? "Reviewing…" : ""}
      </p>
    </div>
  );
}
