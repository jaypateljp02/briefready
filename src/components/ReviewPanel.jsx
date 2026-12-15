import { useMemo, useState } from "react";
import HighlightedRequest from "./HighlightedRequest.jsx";
import ItemList from "./ItemList.jsx";
import BriefEditor from "./BriefEditor.jsx";
import ChecklistEditor from "./ChecklistEditor.jsx";
import QuestionsEditor from "./QuestionsEditor.jsx";
import CopyBar from "./CopyBar.jsx";
import SharePanel from "./SharePanel.jsx";
import Timeline from "./Timeline.jsx";
import ScopeChanges from "./ScopeChanges.jsx";
import { useClientLink } from "../useClientLink.js";
import { useClientQuestions } from "../useClientQuestions.js";
import { applyClientAnswers, answerProgress, shareTitle } from "../core/clientAnswers.js";
import { LANGUAGE_NAMES } from "../core/language.js";

const TABS = ["Review", "Brief", "Checklist", "Questions"];

export default function ReviewPanel({ review, fields, setFields, checklist, setChecklist, questions, setQuestions, link, setLink, onNewRequest, onEditRequest }) {
  const [activeTab, setActiveTab] = useState("Review");
  const [focused, setFocused] = useState(null);
  const clientLink = useClientLink(link, setLink);
  // Hindi or Marathi requests default to that language; Hinglish is written in Roman script, so English.
  const [clientLang, setClientLang] = useState(["hi", "mr"].includes(review.language) ? review.language : "en");
  const preview = useClientQuestions(questions, clientLang);

  // What the Brief shows: the freelancer's fields plus verified client answers.
  const shownFields = useMemo(() => applyClientAnswers(fields, link?.questions, link?.answers), [fields, link]);
  const progress = link ? answerProgress(link.questions, link.answers) : null;
  const clientAnswers = link
    ? link.questions.filter((q) => link.answers?.[q.qid]).map((q) => ({ question: q.question, text: link.answers[q.qid].text, status: link.answers[q.qid].status }))
    : [];

  // Typing into a field makes it the freelancer's own value (it then wins over client answers).
  const editField = (id, value) =>
    setFields((prev) => {
      if (prev.some((f) => f.id === id)) return prev.map((f) => (f.id === id ? { ...f, value, manual: true } : f));
      const shown = shownFields.find((f) => f.id === id);
      return [...prev, { id, label: shown.label, status: shown.status, value, manual: true }];
    });

  // Click on a scope change: show its item and scroll the conversation to it.
  const jumpToChange = (c) => {
    setActiveTab("Review");
    if (c.itemIdx >= 0) focusItem(c.itemIdx);
    else document.getElementById(`message-${c.message}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // Before starting a new link, keep the answers already merged into the Brief.
  const discardLink = () => {
    setFields(shownFields.map(({ clientAnswers: _a, answeredAt: _b, confirmedAt: _c, ...f }) => f));
    setLink(null);
  };

  const focusItem = (idx) => setFocused({ idx, nonce: Date.now() });

  const handleHighlightClick = (idx) => {
    setActiveTab("Review");
    focusItem(idx);
  };

  const { counts, warning } = review;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="sr-only">BriefReady review of the client {review.messages ? "conversation" : "request"}</h1>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">{counts.confirmed} confirmed</span>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">{counts.unclear} unclear</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">{counts.missing} missing</span>
          {review.language && review.language !== "en" && (
            <span className="rounded-full border border-slate-300 px-3 py-1 text-slate-600">Detected: {LANGUAGE_NAMES[review.language]}</span>
          )}
          {progress && (
            <button
              type="button"
              onClick={() => setActiveTab("Brief")}
              className="rounded-full border border-green-300 px-3 py-1 text-green-800 hover:bg-green-50"
              aria-live="polite"
            >
              Client answered {progress.answered} of {progress.total} · {progress.confirmed} confirmed
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onEditRequest}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Edit request
          </button>
          <button
            type="button"
            onClick={onNewRequest}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            New request
          </button>
        </div>
      </div>

      {warning && (
        <div role="status" className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          {warning}
        </div>
      )}
      {counts.unverified > 0 && (
        <p className="mb-4 text-sm text-slate-500">
          {counts.unverified === 1
            ? "1 AI suggestion was downgraded because its quote was not found in the request."
            : `${counts.unverified} AI suggestions were downgraded because their quotes were not found in the request.`}
        </p>
      )}

      <ScopeChanges review={review} onJump={jumpToChange} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label={review.messages ? "Conversation" : "Original request"} className="rounded-md border border-slate-200 p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">{review.messages ? "Conversation" : "Original request"}</h2>
          {review.messages ? (
            <Timeline review={review} focused={focused} onHighlightClick={handleHighlightClick} onItemClick={handleHighlightClick} />
          ) : (
            <HighlightedRequest
              request={review.request}
              items={review.items}
              vagueTerms={review.vagueTerms}
              focused={focused}
              onHighlightClick={handleHighlightClick}
            />
          )}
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
            <BriefEditor fields={shownFields} onChange={editField} />
          )}
          {activeTab === "Checklist" && <ChecklistEditor checklist={checklist} onChange={setChecklist} />}
          {activeTab === "Questions" && (
            <>
              <SharePanel
                link={link}
                questions={questions}
                lang={clientLang}
                setLang={setClientLang}
                preview={preview}
                onSend={() => preview.list && clientLink.send(shareTitle(shownFields), preview.list, clientLang)}
                onClose={clientLink.close}
                onDiscard={discardLink}
                busy={clientLink.busy}
                error={clientLink.error}
              />
              <QuestionsEditor questions={questions} onChange={setQuestions} />
            </>
          )}
        </section>
      </div>

      <CopyBar review={review} fields={shownFields} checklist={checklist} questions={questions} clientAnswers={clientAnswers} />
    </main>
  );
}
