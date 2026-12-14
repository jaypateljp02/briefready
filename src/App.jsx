import { useState } from "react";
import InputPanel from "./components/InputPanel.jsx";
import ReviewPanel from "./components/ReviewPanel.jsx";
import { SAMPLES } from "./core/samples.js";
import { MAX_INPUT_CHARS } from "./core/rules.js";

export default function App() {
  const [requestText, setRequestText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [review, setReview] = useState(null);

  const [fields, setFields] = useState([]);
  const [checklist, setChecklist] = useState([]);
  const [questions, setQuestions] = useState([]);

  const handleSubmit = async () => {
    const text = requestText.trim();
    if (!text) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: text }),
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
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleNewRequest = () => {
    setReview(null);
    setRequestText("");
    setError(null);
    setFields([]);
    setChecklist([]);
    setQuestions([]);
  };

  if (review) {
    return (
      <ReviewPanel
        review={review}
        fields={fields}
        setFields={setFields}
        checklist={checklist}
        setChecklist={setChecklist}
        questions={questions}
        setQuestions={setQuestions}
        onNewRequest={handleNewRequest}
      />
    );
  }

  return (
    <InputPanel
      value={requestText}
      onChange={setRequestText}
      onSubmit={handleSubmit}
      loading={loading}
      error={error}
      samples={SAMPLES}
      maxChars={MAX_INPUT_CHARS}
    />
  );
}
