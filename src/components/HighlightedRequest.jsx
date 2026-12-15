import { useEffect, useRef, useState } from "react";

// Splits `request` into text segments at every item-span and vague-term
// boundary, so each segment can carry its own highlight/underline styling.
function buildSegments(request, items, vagueTerms) {
  const bounds = new Set([0, request.length]);
  const spanItems = items
    .map((it, idx) => ({ ...it, idx }))
    .filter((it) => it.span);
  for (const it of spanItems) {
    bounds.add(it.span.start);
    bounds.add(it.span.end);
  }
  for (const v of vagueTerms) {
    bounds.add(v.start);
    bounds.add(v.end);
  }
  const sorted = [...bounds].sort((a, b) => a - b);

  const segments = [];
  for (let k = 0; k < sorted.length - 1; k++) {
    const start = sorted[k];
    const end = sorted[k + 1];
    if (start >= end) continue;
    let covering = null;
    for (const it of spanItems) {
      if (it.span.start <= start && it.span.end >= end) {
        const width = it.span.end - it.span.start;
        if (!covering || width < covering.span.end - covering.span.start) covering = it;
      }
    }
    const isVague = vagueTerms.some((v) => v.start <= start && v.end >= end);
    segments.push({ text: request.slice(start, end), item: covering, isVague, key: start });
  }
  return segments;
}

export default function HighlightedRequest({ request, items, vagueTerms, focused, onHighlightClick }) {
  const segments = buildSegments(request, items, vagueTerms);
  const itemRefs = useRef(new Map());
  const [flashIdx, setFlashIdx] = useState(null);

  useEffect(() => {
    if (focused == null) return;
    const el = itemRefs.current.get(focused.idx);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashIdx(focused.idx);
    const t = setTimeout(() => setFlashIdx(null), 900);
    return () => clearTimeout(t);
  }, [focused]);

  return (
    <div className="whitespace-pre-wrap break-words leading-relaxed text-slate-800">
      {segments.map((seg) => {
        const { item } = seg;
        const classes = [];
        if (item?.label === "Confirmed") classes.push("bg-green-100");
        if (item?.label === "Unclear") classes.push("bg-amber-100");
        if (seg.isVague) classes.push("underline decoration-dotted decoration-amber-500 underline-offset-2");
        if (item && flashIdx === item.idx) classes.push("ring-2 ring-amber-500 rounded-sm");

        if (!item) {
          return (
            <span key={seg.key} className={classes.join(" ")}>
              {seg.text}
            </span>
          );
        }

        return (
          <button
            key={seg.key}
            type="button"
            ref={(el) => {
              if (el) itemRefs.current.set(item.idx, el);
            }}
            onClick={() => onHighlightClick(item.idx)}
            className={`inline rounded-sm px-0 text-left font-normal ${classes.join(" ")}`}
            aria-label={`${seg.text} (${item.label}: ${item.text})`}
          >
            {seg.text}
          </button>
        );
      })}
    </div>
  );
}
