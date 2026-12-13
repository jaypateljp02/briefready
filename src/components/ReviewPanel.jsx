import { useState } from "react";
import HighlightedRequest from "./HighlightedRequest.jsx";
import ItemList from "./ItemList.jsx";
import BriefEditor from "./BriefEditor.jsx";
import ChecklistEditor from "./ChecklistEditor.jsx";
import QuestionsEditor from "./QuestionsEditor.jsx";
import CopyBar from "./CopyBar.jsx";
import SharePanel from "./SharePanel.jsx";

const TABS = ["Review", "Brief", "Checklist", "Questions"];

// Short project name shown to the client, e.g. "Website for bakery".
function projectTitle(fields) {
  const d = fields.find((f) => f.id === "deliverable");
  return d && d.status === "Confirmed" && d.value !== "To be confirmed" ? d.value.slice(0, 80) : "";
}

export default function ReviewPanel({ review, fields, setFields, checklist, setChecklist, questions, setQuestions, onNewRequest, share, link }) {
  const [activeTab, setActiveTab] = useState("Review");
  const [focused, setFocused] = useState(null);

  const focusItem = (idx) => setFocused({ idx, nonce: Date.now() });

  const handleHighlightClick = (idx) => {
    setActiveTab("Review");
    focusItem(idx);
  };

  const { counts, warning } = review;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">{counts.confirmed} confirmed</span>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">{counts.unclear} unclear</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">{counts.missing} missing</span>
        </div>
        <button
          type="button"
          onClick={onNewRequest}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          New request
        </button>
      </div>

      {warning && (
        <div role="status" className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          {warning}
        </div>
      )}
      {share && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-900">
          <span>
            <span className="font-semibold">
              Client answered {link.progress.answered} of {link.progress.total} · {link.progress.confirmed} confirmed
            </span>
            <span className="text-green-800"> · {link.status}</span>
          </span>
          {activeTab !== "Questions" && (
            <button type="button" onClick={() => setActiveTab("Questions")} className="font-medium underline">
              See answers
            </button>
          )}
        </div>
      )}
      {counts.unverified > 0 && (
        <p className="mb-4 text-sm text-slate-500">
          {counts.unverified === 1
            ? "1 AI suggestion was downgraded because its quote was not found in the request."
            : `${counts.unverified} AI suggestions were downgraded because their quotes were not found in the request.`}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label="Original request" className="rounded-md border border-slate-200 p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Original request</h2>
          <HighlightedRequest
            request={review.request}
            items={review.items}
            vagueTerms={review.vagueTerms}
            focused={focused}
            onHighlightClick={handleHighlightClick}
          />
        </section>

        <section aria-label="Review details" className="rounded-md border border-slate-200 p-4">
          <div role="tablist" className="mb-4 flex gap-1 border-b border-slate-200">
            {TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`rounded-t-md px-3 py-2 text-sm font-medium focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 ${
                  activeTab === tab
                    ? "border-b-2 border-slate-800 text-slate-900"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === "Review" && <ItemList items={review.items} focused={focused} onItemClick={focusItem} />}
          {activeTab === "Brief" && (
            <BriefEditor
              fields={fields}
              onChange={(id, value) => setFields((prev) => prev.map((f) => (f.id === id ? { ...f, value } : f)))}
            />
          )}
          {activeTab === "Checklist" && <ChecklistEditor checklist={checklist} onChange={setChecklist} />}
          {activeTab === "Questions" && (
            <>
              <QuestionsEditor questions={questions} onChange={setQuestions} />
              <SharePanel share={share} questions={questions} title={projectTitle(fields)} link={link} />
            </>
          )}
        </section>
      </div>

      <CopyBar review={review} fields={fields} checklist={checklist} questions={questions} />
    </div>
  );
}
