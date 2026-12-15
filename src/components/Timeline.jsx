// Conversation view: one card per message, with its highlighted text and the
// requirements found in it, each with a badge (New, Added later, Changed, ...).
import HighlightedRequest from "./HighlightedRequest.jsx";
import ChangeBadge from "./ChangeBadge.jsx";

// Moves spans from full-text positions to positions inside one message.
// Items keep their position in the list, so a click still points at the right item.
function forMessage(review, m) {
  const inside = (s) => s && s.start >= m.start && s.end <= m.end;
  const shift = (s) => ({ start: s.start - m.start, end: s.end - m.start });
  return {
    items: review.items.map((it) => (inside(it.span) ? { ...it, span: shift(it.span) } : { ...it, span: null })),
    vagueTerms: review.vagueTerms.filter(inside).map((v) => ({ ...v, ...shift(v) })),
  };
}

export default function Timeline({ review, focused, onHighlightClick, onItemClick }) {
  return (
    <ol className="space-y-3">
      {review.messages.map((m) => {
        const { items, vagueTerms } = forMessage(review, m);
        const found = review.items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.message === m.index);
        return (
          <li key={m.index} id={`message-${m.index}`} className="rounded-md border border-slate-200 p-3">
            <div className="mb-1 flex flex-wrap items-baseline gap-2 text-xs text-slate-500">
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-medium text-white">M{m.index}</span>
              {m.author && <span className="font-semibold text-slate-700">{m.author}</span>}
              {m.time && <span>{m.time}</span>}
            </div>
            <HighlightedRequest request={m.text} items={items} vagueTerms={vagueTerms} focused={focused} onHighlightClick={onHighlightClick} />
            {found.length > 0 && (
              <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                {found.map(({ it, idx }) => (
                  <li key={idx}>
                    <button type="button" onClick={() => onItemClick(idx)} className="flex w-full flex-wrap items-center gap-1.5 rounded px-1 text-left text-sm hover:bg-slate-50">
                      <ChangeBadge item={it} showMessage={false} />
                      <span className={it.superseded ? "text-slate-500 line-through" : "text-slate-800"}>{it.text}</span>
                      <span className={`text-xs ${it.label === "Confirmed" ? "text-green-700" : "text-amber-700"}`}>({it.label})</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
