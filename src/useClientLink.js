// Freelancer side of the client link: create it, close it, and fetch new answers.
//
// Polling (every 4 s) runs only while it is useful. It stops when:
//   - the tab is hidden (and restarts at once when the tab is visible again),
//   - the link is closed or has expired,
//   - every question has an answer.
import { useEffect, useState } from "react";
import { answerProgress } from "./core/clientAnswers.js";

export const POLL_MS = 4000;

async function readJson(res) {
  try { return await res.json(); } catch { return {}; }
}

export function useClientLink(link, setLink) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const finished = !link || link.closed || link.expired || answerProgress(link.questions, link.answers).allAnswered;
  const id = link?.id;
  const token = link?.ownerToken;

  useEffect(() => {
    if (finished || !id) return undefined;
    let stopped = false;
    let inFlight = false;
    let timer = null;
    // Only touch the link we started with, in case the freelancer starts a new one meanwhile.
    const update = (fn) => setLink((l) => (l && l.id === id ? fn(l) : l));

    const poll = async () => {
      clearTimeout(timer);
      if (stopped || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/brief?id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`);
        if (res.status === 404) update((l) => ({ ...l, expired: true }));
        else if (res.status === 403) update((l) => ({ ...l, expired: true }));
        else if (res.ok) {
          const body = await res.json();
          update((l) =>
            JSON.stringify(l.answers) === JSON.stringify(body.answers) && l.closed === body.closed
              ? l // nothing new: keep the same object so React does not re-render
              : { ...l, answers: body.answers || {}, closed: Boolean(body.closed) },
          );
        }
      } catch {
        // Network blip: just try again on the next tick.
      } finally {
        inFlight = false;
      }
      if (!stopped && !document.hidden) timer = setTimeout(poll, POLL_MS);
    };

    const onVisibility = () => (document.hidden ? clearTimeout(timer) : poll());
    document.addEventListener("visibilitychange", onVisibility);
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [id, token, finished, setLink]);

  // questions: [{ field, question, text }], where text is in the client's language.
  const send = async (title, all, language = "en") => {
    const questions = all.filter((q) => (q.text || q.question || "").trim()); // same filter as the server, so indexes line up
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, language, questions: questions.map(({ field, question, text }) => ({ field, question: text || question })) }),
      });
      const body = await readJson(res);
      if (!res.ok) return setError(body.error || `Could not create the link (${res.status}).`);
      setLink({
        id: body.id,
        ownerToken: body.ownerToken,
        clientUrl: body.clientUrl,
        expiresAt: body.expiresAt,
        language,
        // The English original stays only in this browser, so the freelancer can read every question.
        questions: body.questions.map((q, i) => ({ ...q, original: language === "en" ? undefined : questions[i]?.question })),
        answers: {},
        closed: false,
      });
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    if (!link) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: link.id, token: link.ownerToken }),
      });
      const body = await readJson(res);
      if (res.status === 404) setLink({ ...link, expired: true });
      else if (!res.ok) setError(body.error || "Could not close the link.");
      else setLink({ ...link, closed: true });
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return { send, close, busy, error, polling: !finished };
}
