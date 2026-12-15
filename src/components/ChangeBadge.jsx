// Shows where an item came from in a conversation: its message and what happened to it.
const STYLES = {
  added: ["Added later", "border-blue-300 bg-blue-50 text-blue-800"],
  changed: ["Changed", "border-purple-300 bg-purple-50 text-purple-800"],
  removed: ["Removed", "border-orange-300 bg-orange-50 text-orange-800"],
  contradiction: ["Contradiction", "border-red-300 bg-red-50 text-red-700"],
  replaced: ["Replaced later", "border-slate-300 bg-slate-50 text-slate-500 line-through"],
  new: ["New", "border-slate-300 bg-white text-slate-600"],
};

export function changeKind(item) {
  if (item.superseded) return "replaced";
  return item.change || "new";
}

export default function ChangeBadge({ item, showMessage = true }) {
  if (item.message == null) return null;
  const [text, cls] = STYLES[changeKind(item)];
  return (
    <span className="inline-flex items-center gap-1">
      {showMessage && <span className="rounded bg-slate-800 px-1.5 py-0.5 text-xs font-medium text-white">M{item.message}</span>}
      <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${cls}`}>{text}</span>
    </span>
  );
}
