// "Scope changes" box shown above a conversation review. Each line jumps to its message.
import { changeLine } from "../core/verifier.js";

const COLORS = {
  added: "border-blue-200 hover:bg-blue-50",
  changed: "border-purple-200 hover:bg-purple-50",
  removed: "border-orange-200 hover:bg-orange-50",
  contradiction: "border-red-200 hover:bg-red-50",
};

export default function ScopeChanges({ review, onJump }) {
  const changes = review.changes || [];
  if (!review.messages) return null;
  return (
    <section aria-label="Scope changes" className="mb-4 rounded-md border border-purple-200 bg-purple-50/40 p-3">
      <h2 className="text-sm font-semibold text-slate-800">
        Scope changes{" "}
        <span className="font-normal text-slate-600">
          · {review.messages.length} messages · {changes.length ? review.changeSummary : "no changes after the first message"}
        </span>
      </h2>
      {changes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {changes.map((c, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onJump(c)}
                className={`rounded-md border bg-white px-2 py-1 text-left text-xs text-slate-800 ${COLORS[c.type]}`}
              >
                {changeLine(c)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
