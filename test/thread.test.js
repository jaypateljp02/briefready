// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseThread, threadFormat, threadLimitError, messageAt, MAX_MESSAGES } from "../src/core/thread.js";

// Every message's start/end must point exactly at its text in the full paste.
function assertSpans(full, messages) {
  for (const m of messages) assert.equal(full.slice(m.start, m.end), m.text, `span of M${m.index}`);
}

const ANDROID = `12/12/26, 10:10 pm - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them. Tap to learn more.
12/12/26, 10:15 pm - Priya Bakes: Hi! Need a website for my bakery. Budget ₹10,000.
12/12/26, 10:16 pm - Priya Bakes: Pages: Home, Menu, Contact
Deadline 10 January.
12/12/26, 10:20 pm - Jay: Sure, noted.
13/12/26, 9:02 am - Priya Bakes: Can we also add a Gallery page? Budget can go to ₹15,000.`;

test("WhatsApp Android export: headers, multi-line messages, system lines skipped", () => {
  const ms = parseThread(ANDROID);
  assert.equal(threadFormat(ANDROID), "whatsapp");
  assert.equal(ms.length, 4);
  assert.deepEqual(ms.map((m) => m.author), ["Priya Bakes", "Priya Bakes", "Jay", "Priya Bakes"]);
  assert.equal(ms[0].time, "12/12/26, 10:15 pm");
  assert.equal(ms[1].text, "Pages: Home, Menu, Contact\nDeadline 10 January.");
  assert.equal(ms[3].index, 4);
  assertSpans(ANDROID, ms);
});

test("WhatsApp iOS export with seconds, AM/PM and invisible marks", () => {
  const ios = "‎[12/12/26, 10:15:30 PM] Rahul Mehta: Need an app for my gym\n[13/12/26, 9:01:02 AM] Rahul Mehta: Members should book classes\nand pay online\n[13/12/26, 9:05:00 AM] Jay: Okay";
  const ms = parseThread(ios);
  assert.equal(ms.length, 3);
  assert.equal(ms[0].author, "Rahul Mehta");
  assert.equal(ms[0].time, "12/12/26, 10:15:30 PM");
  assert.equal(ms[1].text, "Members should book classes\nand pay online");
  assertSpans(ios, ms);
});

test("email thread with From: headers, kept in date order", () => {
  const email = `From: Asha Rao <asha@example.com>
Sent: Monday, 14 December 2026 10:00
To: Jay
Subject: Website

Hi Jay, we need a 3-page site. Budget 20k.

From: Asha Rao <asha@example.com>
Sent: Tuesday, 15 December 2026 11:30
To: Jay
Subject: RE: Website

Sorry, make it 4 pages, add a Blog.`;
  const ms = parseThread(email);
  assert.equal(threadFormat(email), "email");
  assert.equal(ms.length, 2);
  assert.equal(ms[0].author, "Asha Rao");
  assert.equal(ms[0].text, "Hi Jay, we need a 3-page site. Budget 20k.");
  assert.equal(ms[1].text, "Sorry, make it 4 pages, add a Blog.");
  assertSpans(email, ms);
});

test("email reply chain (newest on top, 'On ... wrote:') is put oldest first", () => {
  const reply = `Actually the deadline is now 30 January.

On Mon, 14 Dec 2026 at 10:15, Asha Rao <asha@example.com> wrote:
> We need it by 20 January.`;
  const ms = parseThread(reply);
  assert.equal(ms.length, 2);
  assert.equal(ms[0].author, "Asha Rao");
  assert.match(ms[0].text, /20 January/);
  assert.match(ms[1].text, /30 January/);
  assert.equal(ms[0].index, 1);
  assertSpans(reply, ms);
});

test("plain text falls back to blocks split by blank lines or ---", () => {
  const plain = "Need a site for my salon.\n\nAlso online booking please.\n---\nBudget 12k";
  const ms = parseThread(plain);
  assert.equal(threadFormat(plain), "blocks");
  assert.deepEqual(ms.map((m) => m.text), ["Need a site for my salon.", "Also online booking please.", "Budget 12k"]);
  assert.equal(ms[0].author, null);
  assertSpans(plain, ms);
});

test("Windows line endings keep correct spans", () => {
  const crlf = "12/12/26, 10:15 pm - A: first\r\nsecond line\r\n12/12/26, 10:16 pm - B: third";
  const ms = parseThread(crlf);
  assert.equal(ms.length, 2);
  assert.equal(ms[0].text, "first\r\nsecond line");
  assertSpans(crlf, ms);
});

test("the two sample conversations parse as intended", async () => {
  const { SAMPLES } = await import("../src/core/samples.js");
  const bakery = SAMPLES.find((s) => s.name === "Bakery WhatsApp chat");
  const ms = parseThread(bakery.text);
  assert.equal(ms.length, 8);
  assert.equal(ms[0].author, "Priya (Sweet Crumbs)");
  assert.equal(ms[2].author, "Jay");
  assertSpans(bakery.text, ms);
  const email = SAMPLES.find((s) => s.name === "Internship email thread");
  const es = parseThread(email.text);
  assert.equal(es.length, 3);
  assert.equal(es[0].author, "Neha Kulkarni");
  assert.match(es[0].text, /^Hi team/);
  assert.match(es[2].text, /23 December\.$/);
  assertSpans(email.text, es);
});

test("limits and helpers", () => {
  assert.match(threadLimitError("x".repeat(12001), [{}]), /too long/);
  assert.match(threadLimitError("x", Array.from({ length: MAX_MESSAGES + 1 }, () => ({}))), /61 messages/);
  assert.match(threadLimitError("", []), /No messages/);
  assert.equal(threadLimitError("ok", [{}]), null);
  const ms = parseThread(ANDROID);
  assert.equal(messageAt(ms, ms[1].start + 3).index, 2);
  assert.equal(messageAt(ms, 0), null);
});
