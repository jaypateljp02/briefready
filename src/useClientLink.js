import { useCallback, useEffect, useRef, useState } from "react";
import { applyClientAnswers, answerProgress } from "./core/clientAnswers.js";

const POLL_MS = 4000;
const EMPTY = { answers: {}, closed: false, expired: false, error: null, checkedAt: 0 };

// Everything about the freelancer's side of a client answer link:
// creating it, polling for answers, merging them into the brief, and closing it.
//
// Polling runs every 4 s only while ALL of these are true:
//   the tab is visible, the link is open (not closed or expired), and not every question is answered.
// When the tab becomes visible again it checks once straight away.
export function useClientLink({ share, setShare, fields, setFields, checklist, setChecklist }) {
  const [live, setLive] = useState(EMPTY);
  const [visible, setVisible] = useState(() => typeof document === "undefined" || !document.hidden);
  const latest = useRef({});
  latest.current = { share, fields, checklist };

  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  const poll = useCallback(async () => {
    const s = latest.current.share;
    if (!s) return;
    try {
      const res = await fetch(`/api/brief?id=${encodeURIComponent(s.id)}&token=${encodeURIComponent(s.ownerToken)}`);
      if (latest.current.share?.id !== s.id) return; // a new link was created meanwhile
      if (res.status === 404 || res.status === 403) return setLive((l) => ({ ...l, expired: true }));
      if (!res.ok) return setLive((l) => ({ ...l, error: "Could not check for answers. Retrying…" }));
      const data = await res.json();
      const answers = data.answers || {};
      const { fields: f, checklist: c, share: cur } = latest.current;
      const merged = applyClientAnswers({ fields: f, checklist: c, questions: cur.questions, answers, applied: cur.applied || {} });
      if (merged.changed.length) {
        setFields(merged.fields);
        setChecklist(merged.checklist);
        setShare({ ...cur, applied: merged.applied });
      }
      setLive({ answers, closed: !!data.closed, expired: false, error: null, checkedAt: Date.now() });
    } catch {
      setLive((l) => ({ ...l, error: "Offline? Retrying…" }));
    }
  }, [setFields, setChecklist, setShare]);

  // New or restored link: reset and check once.
  const shareId = share?.id;
  useEffect(() => {
    setLive(EMPTY);
    if (shareId) poll();
  }, [shareId, poll]);

  const progress = answerProgress(share?.questions, live.answers);
  const allAnswered = progress.total > 0 && progress.answered === progress.total;
  const active = !!share && visible && !live.closed && !live.expired && !allAnswered;

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(poll, POLL_MS);
    return () => clearInterval(timer);
  }, [active, poll]);

  // Coming back to the tab: check immediately instead of waiting 4 s.
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (visible && !wasVisible.current && latest.current.share) poll();
    wasVisible.current = visible;
  }, [visible, poll]);

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  const create = async ({ title, language, questions }) => {
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, language, questions: questions.map((q) => ({ field: q.field, question: q.question })) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || `Could not create the link (${res.status}).`);
      setShare({ id: data.id, ownerToken: data.ownerToken, clientUrl: data.clientUrl, expiresAt: data.expiresAt, questions: data.questions, title, applied: {} });
    } catch (e) {
      setCreateError(e.message || "Could not create the link. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const close = async () => {
    if (!share) return;
    try {
      const res = await fetch("/api/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: share.id, token: share.ownerToken }),
      });
      if (res.ok) setLive((l) => ({ ...l, closed: true }));
    } catch {
      setLive((l) => ({ ...l, error: "Could not close the link. Please try again." }));
    }
  };

  let status = "Checking for answers every few seconds";
  if (live.expired) status = "This link has expired";
  else if (live.closed) status = "Closed: the client can no longer answer";
  else if (allAnswered) status = "All questions answered";
  else if (!visible) status = "Paused while this tab is hidden";

  return { live, progress, allAnswered, status, create, creating, createError, close, refresh: poll };
}
