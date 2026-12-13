import { useEffect, useState } from "react";

// "just now", "2 min ago", "3 h ago"
function timeAgo(ts, now) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export default function BriefEditor({ fields, onChange }) {
  // Re-render every 30 s so "2 min ago" stays correct.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="space-y-3">
      {fields.map((field) => {
        const isPlaceholder = field.value === "To be confirmed";
        const client = field.clientAnswer;
        const fromClient = field.source === "client" && !isPlaceholder;
        // Flash green only for answers that just arrived, not after a page reload.
        const fresh = field.updatedAt && Date.now() - field.updatedAt < 10000;
        return (
          <div key={`${field.id}-${fresh ? field.updatedAt : "x"}`} className={`rounded-md ${fresh && fromClient ? "flash-green" : ""}`}>
            <label htmlFor={`field-${field.id}`} className="mb-1 block text-sm font-medium text-slate-700">{field.label}</label>
            <input
              id={`field-${field.id}`}
              aria-describedby={client ? `field-${field.id}-client` : undefined}
              type="text"
              value={field.value}
              onChange={(e) => onChange(field.id, e.target.value)}
              className={`w-full rounded-md border px-3 py-2 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 ${
                isPlaceholder ? "border-amber-400 bg-amber-50" : fromClient ? "border-green-500 bg-green-50" : "border-slate-300"
              }`}
            />
            {client && client.status === "Confirmed" && fromClient && (
              <span id={`field-${field.id}-client`} className="mt-1 block text-xs text-green-700">Answered by client · {timeAgo(client.answeredAt, now)}</span>
            )}
            {client && client.status !== "Confirmed" && (
              <span id={`field-${field.id}-client`} className="mt-1 block text-xs text-amber-800">
                Client said "{client.text}": {client.reason} · {timeAgo(client.answeredAt, now)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
