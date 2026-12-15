import { useState } from "react";
import { questionsToText } from "../core/verifier.js";

export default function QuestionsEditor({ questions, onChange }) {
  const [newText, setNewText] = useState("");
  const [copied, setCopied] = useState(false);

  const updateText = (idx, question) => {
    const next = questions.slice();
    next[idx] = { ...next[idx], question, source: "custom" }; // no longer the template text
    onChange(next);
  };

  const remove = (idx) => {
    onChange(questions.filter((_, i) => i !== idx));
  };

  const move = (idx, dir) => {
    const next = questions.slice();
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    onChange(next);
  };

  const add = () => {
    if (!newText.trim()) return;
    onChange([...questions, { question: newText.trim(), field: "other", source: "custom" }]);
    setNewText("");
  };

  const copy = async () => {
    const text = questionsToText({ questions });
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div>
      <ol className="space-y-2">
        {questions.map((q, idx) => (
          <li key={idx} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-right text-sm text-slate-500">{idx + 1}.</span>
            <input
              type="text"
              aria-label={`Question ${idx + 1}`}
              value={q.question}
              onChange={(e) => updateText(idx, e.target.value)}
              className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm focus:outline-2 focus:outline-offset-1 focus:outline-slate-500"
            />
            <button
              type="button"
              onClick={() => move(idx, -1)}
              disabled={idx === 0}
              aria-label="Move up"
              className="rounded px-1.5 py-1 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-30"
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => move(idx, 1)}
              disabled={idx === questions.length - 1}
              aria-label="Move down"
              className="rounded px-1.5 py-1 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-30"
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() => remove(idx)}
              aria-label={`Delete question ${idx + 1}`}
              className="rounded px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-red-600"
            >
              ×
            </button>
          </li>
        ))}
      </ol>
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
          placeholder="Add a question"
          aria-label="New question"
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
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-md bg-slate-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          Copy questions
        </button>
        <span aria-live="polite" className="text-sm text-green-700">
          {copied ? "Copied!" : ""}
        </span>
      </div>
    </div>
  );
}
