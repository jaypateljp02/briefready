import { useEffect, useState } from "react";
import { timeAgo, PLACEHOLDER, fieldStatusLabel } from "../core/clientAnswers.js";

const STATUS_STYLE = { Confirmed: "bg-green-100 text-green-800", Unclear: "bg-amber-100 text-amber-800", Missing: "bg-slate-100 text-slate-600" };

const FLASH_MS = 15000;

// Re-render every 30 s so "2 min ago" stays true.
function useNow(ms) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export default function BriefEditor({ fields, onChange }) {
  const now = useNow(30000);
  return (
    <div className="space-y-3">
      {fields.map((field) => {
        const isPlaceholder = field.value === PLACEHOLDER;
        const latest = field.clientAnswers?.reduce((a, b) => ((b.answeredAt || 0) > (a.answeredAt || 0) ? b : a));
        // Key changes when a new confirmed answer arrives, so the flash plays once per answer.
        const fresh = field.fromClient && now - field.confirmedAt < FLASH_MS;
        return (
          <div key={`${field.id}-${field.confirmedAt || 0}`} className={`rounded-md ${fresh ? "flash-green" : ""}`}>
            <label className="block">
              <span className="mb-1 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700">
                {field.label}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[field.status] || STATUS_STYLE.Missing}`}>{fieldStatusLabel(field)}</span>
              </span>
              <input
                type="text"
                value={field.value}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={`w-full rounded-md border px-3 py-2 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 ${
                  field.fromClient ? "border-green-500 bg-green-50" : isPlaceholder ? "border-amber-400 bg-amber-50" : "border-slate-300"
                }`}
              />
            </label>
            {field.history?.length > 1 && (
              // Older values replaced in later messages read "→"; additions read "+".
              <p className="mt-1 text-xs text-purple-700">
                History:{" "}
                {field.history.map((h, i) => (
                  <span key={i}>
                    {i > 0 && (h.removed ? " − " : field.history[i - 1].replaced ? " → " : " + ")}
                    <span className={h.replaced ? "line-through" : ""}>{h.text}</span> (M{h.message})
                  </span>
                ))}
              </p>
            )}
            {latest && (
              <p className={`mt-1 text-xs ${latest.status === "Confirmed" ? "text-green-700" : "text-amber-800"}`}>
                {latest.status === "Confirmed" ? (
                  <>Answered by client · {timeAgo(latest.answeredAt, now)}{field.manual ? ` (client said “${latest.text}”)` : ""}</>
                ) : (
                  <>Client said “{latest.text}” · {timeAgo(latest.answeredAt, now)} · still unclear: {latest.reason}</>
                )}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
