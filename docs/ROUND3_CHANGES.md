# Round 3 changes: promised vs delivered

BriefReady, team VanMitra (Jay Haresh Patel, solo). Build window: 13 Dec 2026, 11:59 PM IST to 16 Dec 2026, 11:59 PM IST.

**Build-window note.** Before the Round 3 window opened, 4 commits of Improvement 1 were pushed by mistake (13 Dec 2026, 5:39–5:54 PM IST: `a362668`, `02773fc`, `8dce180`, `7d6b263`). They were reverted with a public revert commit, `6d6f004` (14 Dec 2026, 1:28 PM IST), which restored the Round 2 code; no history was rewritten. The feature was then rebuilt from scratch inside the window (from `2ff50eb`, 14 Dec 2026, 2:57 PM IST).

In Round 2 we promised exactly three improvements. All three are delivered and live, together with the Round 2 fixes and a self-guided demo for online judging.

## 1. Client answer link

**Promised:** "The freelancer sends the client a link; the client answers the questions on their phone. Every answer goes through the same verifier ("ASAP" stays Unclear, "20 January" becomes Confirmed) and the freelancer's brief fills in as answers arrive."

**Delivered:**
- **Send to client** on the Questions tab gives a QR code, Copy link, Share on WhatsApp and **Open client view** (for judges on one laptop).
- Mobile-first client page with no login. Answers **save themselves** 3 s after the client stops typing or when they leave the box, with one "Send all answers" button at the end (changed after Jay's real-phone test; see `TESTING.md`, section 8). Every answer is checked on the server by `verifyAnswer` (no AI): "ASAP" stays Unclear with a reason, "20 January" is Confirmed.
- The freelancer's Brief updates within about 4 seconds, with a green flash, "Answered by client" and the time. Live checks measured 1.4–4.4 s.
- Stop accepting answers, send a new link, and the page reloads without losing the link.
- **Security:** unguessable 16-character ids; a secret owner token, stored only as a SHA-256 hash and compared in constant time; rate limits; answers limited to 500 characters.
- **Expiry:** both Redis keys are deleted 7 days after creation, at the same moment.

**Changes and why:**
- **Polling every 4 s, not live push.** It is simple and reliable on Vercel functions. Polling stops when the tab is hidden, the link is closed or expired, or every question is answered, to save requests.
- **The freelancer's own edits win over client answers.** The freelancer is the final decision-maker.

## 2. Conversation and scope-change tracking

**Promised:** "Paste a whole WhatsApp or email thread instead of one message. BriefReady tracks each requirement across messages and shows what was added, changed or contradicted later, and in which message."

**Delivered:**
- A **Conversation** mode that splits WhatsApp exports (Android and iOS formats), email threads (oldest first or reply chains) and plain text into numbered messages, with no AI.
- A **Scope changes** panel: *Added later (M5)*, *Budget changed (M2 → M5)*, *Removed (M6): Prices page*, *Contradiction (M7 vs M8)*. Each entry is clickable and jumps to the message and the item.
- **Brief history** per field (e.g. "₹10,000 (M2) → ₹15,000 (M5)"), with the latest value used. A Scope changes section is included in the Markdown.

**Changes and why:**
- **Opening burst.** A client often sends their first request as 2–3 quick messages, so the client's messages within 30 minutes of the first requirement count as the starting point, not as "added later". Found in live testing.
- **"Removed" added after the accuracy eval.** The eval showed "drop the Prices page" labelled *Added later*. Removed is marked only when the later quote has a removal word AND shares a key word with an earlier item of that field (Jay's safety rule), so a first-message "no online payment" is never Removed.
- **Contradictions are decided by code.** Negation rules ("don't need" vs "do need") run in code, and AI-suggested contradictions are accepted only if both quotes are found. The AI missed a real contradiction in testing, so code now catches it.

## 3. Hindi, Marathi and Hinglish

**Promised:** "Vague-word rules and questions for Indian-language requests (e.g. "jaldi", "sasta", "simple sa"), quote matching that works across scripts, and the option to send client questions in the client's language."

**Delivered:**
- **Quote matching across scripts.** A critical Round 2 bug is fixed: Hindi/Marathi vowel signs were removed during matching, so Devanagari quotes failed. Quotes now match exactly, including Devanagari digits (१५,०००).
- **Language detection with no AI** (English, Hindi, Marathi, Hinglish), shown as "Detected: Hindi".
- **Vague-word rules** for Hinglish, Hindi and Marathi (e.g. jaldi, sasta, simple sa, जल्दी, लवकर), with context rules for risky words. For example, "kuch"/"thoda" are flagged only before a count word ("kuch pages"), and "भारी" only in Marathi text.
- **Client questions in English · हिंदी · मराठी**, with a preview before sending.
  - Questions for brief fields, vague words and contradictions use fixed text that went through the language review below.
  - AI-written questions are translated by Gemini (`/api/translate`) and accepted only if every quoted client word is unchanged; otherwise the reviewed template is used.
- **The client page in Hindi or Marathi.** Hindi/Marathi/Hinglish answers are understood ("15 जनवरी", "दहा दिवसात", "2 lakh"), and "जल्दी" stays Unclear.
- **Language review (77 rows, `docs/LANGUAGE_REVIEW.md`):** Hindi/Marathi text was reviewed in two passes: Claude (chat) checked every row and proposed corrections; Jay read and approved all of them. The 8 corrections include, for example, removing "साधारण" (it usually means "approximately") and "का" (a Marathi question word) from the Hindi markers.

**Changes and why:**
- **Translation is checked by code**, to keep our core rule: the AI never changes the client's own words unchecked.
- **Gemini added quote marks** around ordinary words ("budget"). Found in a live check; code now removes them and the prompt was tightened.
- **Hinglish clients get English questions by default.** Hinglish is written in Roman script, and many Hinglish speakers read English more easily than Devanagari. The freelancer can switch to हिंदी in one click.

## Round 2 fixes (Section 4 of the plan)

| Fix | Status |
|---|---|
| "Edit request" that keeps the text (next to "New request") | Done |
| Copy bar no longer covers content on phones | Done (sticky only on wider screens) |
| A manually edited brief field becomes "Confirmed (edited by you)" | Done (also in the Markdown; a cleared field is Missing again) |
| Page title and description meta tags for link previews | Done |
| "fast" no longer makes the deadline Unclear (real job posts use it for site speed, e.g. "fast-loading") | Done (it maps to "other"; its question asks which meaning) |
| "Usually takes 2–5 seconds" under the button | Done |
| Devanagari quote matching (found in review) | Done (see improvement 3) |

## For online judging (Section 8 of the plan)

- A **"Try it in 1 minute"** box on the home page: 3 numbered steps and one-click samples (English request, Hinglish WhatsApp chat, Marathi request), each reviewed at once.
- **Open client view** next to the QR code, so one laptop is enough.
- Clear states everywhere: loading text, a 15-second timeout with "Try again" on the client page, an expired-link page, an AI-busy warning, and a database-not-connected message.

## Measured accuracy

The Round 2 eval now has 18 requests: 3 Hindi/Marathi/Hinglish requests and 2 conversations were added. On the live app: **125/126 field statuses match the hand-checked labels, 0 fields wrongly Confirmed, 101/101 quotes exact, 6/6 languages detected, 8/8 expected scope changes found** (after adding "Removed"; 6/7 before). See `TESTING.md`, section 2.

## Known limitations

- **Vague-word lists can't cover every phrasing**, especially in Hinglish, where spelling varies a lot ("jldi", "jaldi"). Missed words are a gap, never a wrong Confirmed: the AI still flags many of them, and the field stays Unclear or Missing unless the quote is found.
- **Short Devanagari text with no marker words defaults to Hindi** (e.g. "बजेट किती लागेल?"). The freelancer can still pick मराठी for the client link.
- **AI-dependent parts vary between runs.** The AI may phrase items differently or miss a requirement; anything it misses shows as Missing. Scope changes depend on the AI giving the right message number for each item.
- **Translation quality** of AI-written questions is checked only for the client's quoted words and the script, not for meaning. Template questions are fully reviewed.
- **Removals need a shared word.** "Removed" is shown only when the removal message names something from the earlier request ("drop the Prices page" after "Home, Services, Prices…"). A removal that uses a different word for the same thing ("skip the rates section") stays *Added later*, still with the right message and quote.
- **Polling, not push:** answers appear within about 4 s, not instantly.
- **One-off failures in testing.** Twice during live checks a request failed once (an English client-link save, and a translation call). Neither repeated in later runs (3 client-link runs in a row and repeated translation calls all passed), and both happened around the time of local network resets. When translation fails, the reviewed template questions are used automatically. See `TESTING.md`.
- **Phone testing is limited:** Jay tested the client page on his own phone, which led to autosave. All scripted checks run at 360 px in Chrome. A check with 2–3 other people is still planned.
