import { useEffect, useState } from "react";
import InputPanel from "./components/InputPanel.jsx";
import ReviewPanel from "./components/ReviewPanel.jsx";
import ClientPage from "./components/ClientPage.jsx";
import { SAMPLES } from "./core/samples.js";
import { MAX_INPUT_CHARS } from "./core/rules.js";
import { useClientLink } from "./useClientLink.js";

// The review, edits and client link are kept in this browser only (localStorage),
// so a page refresh does not lose them. Nothing here is sent to the server.
const SESSION_KEY = "briefready:session";

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    return s && s.review ? s : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage full or blocked (private mode): the app still works, it just won't survive a refresh.
  }
}

// A client opening a shared link: /?c=<id>
const clientId = new URLSearchParams(window.location.search).get("c");

export default function App() {
  if (clientId) return <ClientPage id={clientId} />;
  return <FreelancerApp />;
}

function FreelancerApp() {
  const [saved] = useState(loadSession);
  const [requestText, setRequestText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [review, setReview] = useState(saved?.review || null);

  const [fields, setFields] = useState(saved?.fields || []);
  const [checklist, setChecklist] = useState(saved?.checklist || []);
  const [questions, setQuestions] = useState(saved?.questions || []);
  const [share, setShare] = useState(saved?.share || null);

  const link = useClientLink({ share, setShare, fields, setFields, checklist, setChecklist });

  useEffect(() => {
    saveSession(review ? { review, fields, checklist, questions, share } : null);
  }, [review, fields, checklist, questions, share]);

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
      setShare(null);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleNewRequest = () => {
    if (share && !window.confirm("You have a client link open. Starting a new request will stop showing its answers here. Continue?")) return;
    setReview(null);
    setRequestText("");
    setError(null);
    setFields([]);
    setChecklist([]);
    setQuestions([]);
    setShare(null);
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
        share={share}
        link={link}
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
