import { useState } from "react";

export default function ChecklistEditor({ checklist, onChange }) {
  const [newText, setNewText] = useState("");

  const updateText = (idx, text) => {
    const next = checklist.slice();
    next[idx] = { ...next[idx], text };
    onChange(next);
  };

  const toggle = (idx) => {
    const next = checklist.slice();
    next[idx] = { ...next[idx], status: next[idx].status === "Confirmed" ? "Missing" : "Confirmed" };
    onChange(next);
  };

  const remove = (idx) => {
    onChange(checklist.filter((_, i) => i !== idx));
  };

  const add = () => {
    if (!newText.trim()) return;
    onChange([...checklist, { text: newText.trim(), status: "Missing" }]);
    setNewText("");
  };

  return (
    <div>
      <ul className="space-y-2">
        {checklist.map((item, idx) => (
          <li key={idx} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={item.status === "Confirmed"}
              onChange={() => toggle(idx)}
              aria-label={`Mark "${item.text}" done`}
              className="h-4 w-4 shrink-0"
            />
            <input
              type="text"
              aria-label={`Checklist item ${idx + 1}`}
              value={item.text}
              onChange={(e) => updateText(idx, e.target.value)}
              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500"
            />
            <button
              type="button"
              onClick={() => remove(idx)}
              aria-label={`Delete "${item.text}"`}
              className="rounded px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-red-600"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add a checklist item"
          aria-label="New checklist item"
          className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500"
        />
        <button
          type="button"
          onClick={add}
          className="rounded-md border border-slate-300 px-3 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Add
        </button>
      </div>
    </div>
  );
}
