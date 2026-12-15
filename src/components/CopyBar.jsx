import { useState } from "react";
import { toMarkdown } from "../core/verifier.js";

export default function CopyBar({ review, fields, checklist, questions, clientAnswers }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const updatedReview = { ...review, fields, checklist, questions, clientAnswers };
    const text = toMarkdown(updatedReview);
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
    // On phones the bar sits at the end of the page instead of floating over the fields and buttons.
    <div className="mt-6 flex items-center gap-3 border-t border-slate-200 bg-white/95 p-3 sm:sticky sm:bottom-0 sm:backdrop-blur">
      <button
        type="button"
        onClick={copy}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
      >
        Copy full brief (Markdown)
      </button>
      <span aria-live="polite" className="text-sm font-medium text-green-700">
        {copied ? "Copied!" : ""}
      </span>
    </div>
  );
}
