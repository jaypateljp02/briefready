import { useEffect, useRef, useState } from "react";
import ChangeBadge from "./ChangeBadge.jsx";

const GROUPS = [
  { label: "Confirmed", badge: "bg-green-100 text-green-800 border-green-300" },
  { label: "Unclear", badge: "bg-amber-100 text-amber-800 border-amber-300" },
  { label: "Missing", badge: "bg-slate-100 text-slate-600 border-slate-300" },
];

export default function ItemList({ items, focused, onItemClick }) {
  const cardRefs = useRef(new Map());
  const [flashIdx, setFlashIdx] = useState(null);

  useEffect(() => {
    if (focused == null) return;
    const el = cardRefs.current.get(focused.idx);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashIdx(focused.idx);
    const t = setTimeout(() => setFlashIdx(null), 900);
    return () => clearTimeout(t);
  }, [focused]);

  return (
    <div className="space-y-6">
      {GROUPS.map((group) => {
        const rows = items
          .map((it, idx) => ({ it, idx }))
          .filter(({ it }) => it.label === group.label);
        if (!rows.length) return null;
        return (
          <div key={group.label}>
            <h3 className="mb-2 text-sm font-semibold text-slate-700">
              {group.label} <span className="text-slate-500">({rows.length})</span>
            </h3>
            <ul className="space-y-2">
              {rows.map(({ it, idx }) => {
                const clickable = Boolean(it.span);
                return (
                  <li key={idx}>
                    <div
                      ref={(el) => {
                        if (el) cardRefs.current.set(idx, el);
                      }}
                      role={clickable ? "button" : undefined}
                      tabIndex={clickable ? 0 : undefined}
                      onClick={clickable ? () => onItemClick(idx) : undefined}
                      onKeyDown={
                        clickable
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onItemClick(idx);
                              }
                            }
                          : undefined
                      }
                      className={`rounded-md border p-3 ${clickable ? "cursor-pointer hover:bg-slate-50" : ""} ${
                        flashIdx === idx ? "ring-2 ring-amber-500" : "border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${group.badge}`}>
                          {it.label}
                        </span>
                        <ChangeBadge item={it} />
                      </div>
                      <p className="mt-1 text-sm text-slate-800">{it.text}</p>
                      {it.quote && <p className="mt-1 text-sm italic text-slate-600">&ldquo;{it.quote}&rdquo;</p>}
                      {it.note && <p className="mt-1 text-xs text-slate-500">{it.note}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
