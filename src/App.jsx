import { useEffect, useState } from "react";
import InputPanel from "./components/InputPanel.jsx";
import Footer from "./components/Footer.jsx";
import ReviewPanel from "./components/ReviewPanel.jsx";
import { SAMPLES, QUICK_TRY } from "./core/samples.js";
import { MAX_INPUT_CHARS } from "./core/rules.js";
import { MAX_THREAD_CHARS } from "./core/thread.js";

// The current review and client link are kept in this browser only (localStorage),
// so a refresh does not lose the connection to the client. "New request" clears it.
const SESSION_KEY = "briefready:session";

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY));
    return s && s.review && Array.isArray(s.fields) ? s : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [saved] = useState(loadSession);
  const [requestText, setRequestText] = useState("");
  const [mode, setMode] = useState("single"); // "single" | "thread" (conversation)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [review, setReview] = useState(saved?.review || null);

  const [fields, setFields] = useState(saved?.fields || []);
  const [checklist, setChecklist] = useState(saved?.checklist || []);
  const [questions, setQuestions] = useState(saved?.questions || []);
  const [link, setLink] = useState(saved?.link || null);

  useEffect(() => {
    try {
      if (review) localStorage.setItem(SESSION_KEY, JSON.stringify({ review, fields, checklist, questions, link }));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // Private mode or storage full: the app still works, it just won't survive a refresh.
    }
  }, [review, fields, checklist, questions, link]);

  // textArg/modeArg: used by the one-click samples, which review at once.
  const handleSubmit = async (textArg, modeArg) => {
    const text = (typeof textArg === "string" ? textArg : requestText).trim();
    const useMode = modeArg || mode;
    if (!text) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: text, mode: useMode }),
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (!res.ok) {
        setError(data?.error || `Request failed (${res.status}). Please try again.`);
        return;
      }
      setReview(data);
      setFields(data.fields);
      setChecklist(data.checklist);
      setQuestions(data.questions);
      setLink(null);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  // Leaving a review that has a client link: the link keeps working, but this screen stops following it.
  const okToLeave = () =>
    !link || link.closed || link.expired || window.confirm("You have a client link open. Starting over means this screen stops showing its answers. Continue?");

  // Back to the input with the same text (and mode), to fix it and review again.
  const handleEditRequest = () => {
    if (!okToLeave()) return;
    setRequestText(review.request || requestText);
    setMode(review.messages ? "thread" : "single");
    setReview(null);
    setError(null);
    setLink(null);
  };

  const handleNewRequest = () => {
    if (!okToLeave()) return;
    setReview(null);
    setRequestText("");
    setError(null);
    setFields([]);
    setChecklist([]);
    setQuestions([]);
    setLink(null);
  };

  if (review) {
    return (
      <>
      <ReviewPanel
        review={review}
        fields={fields}
        setFields={setFields}
        checklist={checklist}
        setChecklist={setChecklist}
        questions={questions}
        setQuestions={setQuestions}
        link={link}
        setLink={setLink}
        onNewRequest={handleNewRequest}
        onEditRequest={handleEditRequest}
      />
      <Footer />
      </>
    );
  }

  return (
    <>
    <InputPanel
      value={requestText}
      onChange={setRequestText}
      onSubmit={() => handleSubmit()}
      quickTry={QUICK_TRY.map((q) => ({ ...q, sample: SAMPLES.find((s) => s.name === q.sample) }))}
      onQuickTry={(sample) => {
        const m = sample.kind === "thread" ? "thread" : "single";
        setMode(m);
        setRequestText(sample.text);
        handleSubmit(sample.text, m);
      }}
      loading={loading}
      error={error}
      samples={SAMPLES}
      maxChars={mode === "thread" ? MAX_THREAD_CHARS : MAX_INPUT_CHARS}
      mode={mode}
      onModeChange={setMode}
      onSample={(sample) => {
        setMode(sample.kind === "thread" ? "thread" : "single");
        setRequestText(sample.text);
      }}
    />
    <Footer />
    </>
  );
}
