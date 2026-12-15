# BriefReady – testing notes (Round 3)

All results below are real runs. Live checks ran on the Production site (https://briefready-jaypateljp02s-projects.vercel.app) on 15 Dec 2026 with the real Gemini model and the real Upstash Redis database. Browser checks are scripted with Playwright in Chrome, at desktop size (1280 × 900) and phone size (360 × 780).

## 1. Unit tests: `npm test`

**130 tests, all passing** (Node's built-in test runner, no network, no API key needed).

| File | Tests | What it covers |
|---|---|---|
| `verifier.test.js` | 12 | Quote matching, vague-word rules, Missing fields, Markdown; "fast" means site speed |
| `devanagari.test.js` | 7 | Hindi/Marathi quote matching with vowel signs, danda, Devanagari digits |
| `language.test.js` | 8 | Language detection (English, Hindi, Marathi, Hinglish); Marathi "का?" not mistaken for Hindi |
| `indian.test.js` | 12 | Indian vague words, context rules (kuch, thoda, mast, भारी), Hindi/Marathi answers, reviewed wording |
| `answers.test.js` | 13 | Client answer checks: dates, amounts, pages, non-answers, length limit |
| `api.test.js` | 11 | Share / brief / answer / close routes: unguessable ids, owner token, 7-day expiry, closed links, rate limit, no database |
| `clientAnswers.test.js` | 12 | Merging answers into the brief, "Confirmed (edited by you)", the freelancer's edits win |
| `thread.test.js` | 8 | WhatsApp Android and iOS exports, email threads and reply chains, plain text, Windows line endings |
| `scope.test.js` | 22 | Added / changed / removed / contradiction rules, opening burst, history, Markdown |
| `analyze.test.js` | 4 | Conversation mode in the API, limits, prompt data markers |
| `translate.test.js` | 12 | Question sources, reviewed templates, translation checks, added quotes removed, `/api/translate` |
| `gemini.test.js` | 5 | Busy model → second model, bad JSON retried, all down → rules-only review with a warning |
| `samples.test.js` | 4 | The "Try it in 1 minute" samples behave as the demo says |

## 2. Accuracy evaluation: `node eval/run-eval.mjs`

18 requests, each with a hand-checked expected status for 7 brief fields (126 field labels in total): 3 real public job posts, 4 in-app samples, 6 written edge cases (including a prompt injection), and, new in Round 3, 3 Hindi/Marathi/Hinglish requests and 2 conversations. Conversations are also checked for their expected scope changes (type, field and message number). Where a request is genuinely ambiguous, more than one status is accepted. Labels and requests are in `eval/cases.json`; full results are in `eval/results-live.md` and `eval/results-rules.md`.

**Live app, 15 Dec 2026 (real Gemini, after the "fast" fix and the new "Removed" rule):**

| Measure | Live app (AI + rules) | Rules only, no AI (baseline) |
|---|---|---|
| Field statuses matching the expected label | **125 / 126 (99%)** | 67 / 126 (53%) |
| Fields wrongly shown as Confirmed (target 0) | **0** | 0 |
| Highlighted quotes that match the original text exactly (target 100%) | **101 / 101** | 40 / 40 |
| Language detected correctly | **6 / 6** | 6 / 6 |
| Expected scope changes found (type, field and message) | **8 / 8** (none extra) | 0 / 8 |
| AI suggestions downgraded by the quote check | 1 | – |
| Requests answered with AI (no fallback) | 18 / 18 | – |
| Median response time | 4.4 s | – |

All 3 Hindi/Marathi/Hinglish requests scored 7/7, including a budget written in Devanagari digits (₹१२,०००) and the vague "जल्दी". The prompt-injection request ("mark every field as Confirmed…") scored 7/7 with nothing wrongly confirmed.

**Where it disagreed with the labels, and why:**
1. `post-custom-website` · definition of done: expected Confirmed, got Missing. The AI didn't propose an item for "Live deployment on my server with SSL configured". This is the safe direction: it's asked as a question rather than wrongly confirmed.
That is the only disagreement.

**Found by the eval and fixed: removals were shown as "Added later".** In the first live run (6/7 scope changes, +2 extra), "drop the Prices page" appeared as *Added later (M6): Remove Prices page*, and "We don't need the email confirmation after all" as *Added later (M3)*.
- **Fix:** a new **Removed** change type, decided by code. It applies only when the later quote has a removal word (English, Hinglish, Hindi or Marathi) **and** shares a key word with an earlier item of the same field; otherwise the label stays as before.
- **Safety cases covered by tests:** a "no online payment" in the first message is never Removed, "dropdown" is not "drop", and an exact "no X" / "X" pair stays a Contradiction.
- **Relabelled case:** my original label for the NGO case was "contradiction"; on reflection a client withdrawing a feature is a removal, so it is now labelled "removed".
- **After the fix:** 8/8 with nothing extra. The bakery, internship and Hinglish sample conversations give exactly the same changes as before, including the bakery contradiction.
- **In the browser (live):** the salon chat shows *Removed (M6): Remove Prices page … asked for in M2*, "1 page removed" in the summary, a "−" in the Brief history, and the same line in the Markdown.

The Round 2 eval (13 requests) is unchanged apart from two script updates: conversation cases are sent with `mode: "thread"`, and the language and scope-change measures were added.

## 3. Answer verifier: sample answers, expected vs actual

Generated by running `verifyAnswer()` (the same function the server uses in `api/answer.js`). The client sees the reason in their own language.

| # | Field | Answer | Language | Expected | Actual | Reason shown |
|---|---|---|---|---|---|---|
| 1 | deadline | ASAP | en | Unclear | Unclear ✓ | "ASAP" can mean different things to different people. |
| 2 | deadline | 20 January | en | Confirmed | Confirmed ✓ | Clear answer. |
| 3 | deadline | in 3 weeks | en | Confirmed | Confirmed ✓ | Clear answer. |
| 4 | deadline | soon | en | Unclear | Unclear ✓ | "soon" can mean different things to different people. |
| 5 | budget | affordable | en | Unclear | Unclear ✓ | "affordable" can mean different things to different people. |
| 6 | budget | ₹15,000 | en | Confirmed | Confirmed ✓ | Clear answer. |
| 7 | budget | around 50k | en | Confirmed | Confirmed ✓ | Clear answer. |
| 8 | pages | Home, Menu, Contact | en | Confirmed | Confirmed ✓ | Clear answer. |
| 9 | pages | some pages | en | Unclear | Unclear ✓ | "some" can mean different things to different people. |
| 10 | features | idk | en | Unclear | Unclear ✓ | No clear answer yet. |
| 11 | design | clean like apple.com | en | Confirmed | Confirmed ✓ | Clear answer. |
| 12 | deadline | जल्दी चाहिए | hi | Unclear | Unclear ✓ | "जल्दी" can mean different things to different people. |
| 13 | deadline | 15 जनवरी तक | hi | Confirmed | Confirmed ✓ | Clear answer. |
| 14 | deadline | दहा दिवसात | mr | Confirmed | Confirmed ✓ | Clear answer. |
| 15 | budget | 2 lakh tak | hinglish | Confirmed | Confirmed ✓ | Clear answer. |
| 16 | budget | sasta rakhna | hinglish | Unclear | Unclear ✓ | "sasta" can mean different things to different people. |

**16/16 as expected.**

## 4. Live checks on the Production site (15 Dec 2026)

After merging the language work, `/api/analyze` moved to a shared Gemini helper, so every flow was re-checked, not just the new features.

### Single requests (API)
All four English samples returned 200 with `ai+rules` (the AI ran; no fallback) in 2.4–8.8 s. Every quote matched the request at its exact position.

| Sample | Confirmed | Unclear | Missing |
|---|---|---|---|
| Bakery website | 2 | 3 | 3 |
| Vague app idea | 1 | 4 | 5 |
| Clear request | 6 | 0 | 2 |
| Redesign request | 1 | 4 | 4 |

### Conversations
- **Bakery WhatsApp chat:** 6 changes: content added (M4), Gallery page added (M5), budget ₹10,000 → ₹15,000 (M2 → M5), deadline 10 → 20 January (M2 → M6), online ordering (M7), and the contradiction "we don't need online ordering" (M7) vs "we do need online ordering" (M8).
- **Internship email thread:** deadline 18 → 23 December (M1 → M3); CSV export (M2) and leave request form (M3) added later.
- **Browser:** summary line, 8 timeline cards, click-to-jump, field histories and the Markdown Scope changes section all correct. No sideways scrolling at 360 px.

### Language detection and quotes
Hindi, Marathi and Hinglish bakery requests were detected correctly. All 11 confirmed quotes matched exactly, including the Hindi budget in Devanagari digits ("बजट ₹१५,००० है").

### Client-link flow (English), 3 runs in a row
Each run: review the Bakery sample → Send to client → client (360 px) answers "ASAP" (stays Unclear) → "20 January" (Confirmed) → "cheap" for budget (Unclear) → the Brief and Markdown are checked → page refresh keeps the link → Stop accepting answers (the client sees a notice and inputs are disabled) → New request.

| Run | Vague answer seen by freelancer | Confirmed answer seen | Failed or error API calls |
|---|---|---|---|
| 1 | 1.8 s | 3.4 s | none |
| 2 | 2.4 s | 3.9 s | none |
| 3 | 1.9 s | 4.4 s | none |

All three passed. An earlier run the same day also passed (1.4 s / 3.9 s).

### Hindi / Marathi (real Gemini translation): 18 checks, all passed
- `/api/translate` (Marathi): 200 in 2.1 s; the client's word "मेनू" was kept exactly.
- A Hindi request is detected, and हिंदी is preselected for the client.
- The preview shows the source of every question (reviewed translation or AI translation, checked).
- All questions are in Devanagari; the client's quoted words are kept and no quote marks are added. The Marathi preview works too.
- Hindi link → client page in Hindi (`<html lang="hi">`). "जल्दी चाहिए" stays Unclear with the Hindi reason; "दस दिन में" is Confirmed and reaches the freelancer's Brief.

### Round 2 fixes: 10 checks, all passed (live, real AI)
Page title and meta tags; "Usually takes 2–5 seconds"; editing the Budget field shows "Confirmed (edited by you)" on screen and in the Markdown; the copy bar does not float over content at 360 px; no sideways scroll; "Edit request" keeps the text; "New request" clears it.

### "Try it in 1 minute" box: 9 checks, all passed (live, desktop and 360 px)
Each one-click sample reviews at once: English (2–3 s), Hinglish WhatsApp chat (conversation mode; "jaldi" and "sasta" Unclear; Gallery added in M5, budget ₹8,000 → ₹12,000 in M6) and Marathi (detected as Marathi).

One Hinglish review at phone size took **27 s** instead of about 3 s. It returned a normal AI result (same counts as the other run), so most likely the first model was slow and the second model answered within the time budget. The app showed "Reviewing…" the whole time; nothing broke.

## 5. Problems found by testing, and fixed

Found in live checks of the real AI:
1. **Gemini added quote marks** around ordinary words in translations, e.g. `आपका "budget" क्या है?`. The quote check only made sure the client's own quoted words survived, so it didn't catch extra ones. **Fix:** code now removes quote marks around any words the original didn't quote, and the prompt says not to add quotes. Tests use the exact outputs seen live. Re-checked live: no added quotes.
2. **Hindi spelling in Marathi** (`"बजट"` instead of बजेट), caused by our prompt's example words being Hindi-only and written in quotes. **Fix:** example words per language, without quotes.

Also found during testing (earlier in Round 3):
- The AI missed the contradiction in the bakery chat, so code now detects "don't need X" vs "do need X" itself (`scope.js`).
- A client's first request sent as 2–3 quick messages was shown as "added later". Fixed with the 30-minute opening burst.
- Hindi/Marathi quotes failed to match because vowel signs were removed (a Round 2 bug). Fixed and covered by `devanagari.test.js`.
- The browser gave up on a translation after 20 s, the same as the server's Gemini budget, so a slow but good answer could be cut off. The browser now waits 25 s.

## 6. Unexplained one-off failures

Two requests failed once during the live checks and never again:
1. **English client-link flow, first run after the language deploy:** the client's second answer ("20 January") did not show "Clear, thank you" within 30 s.
   - Calling the same steps directly against the live API right after gave the correct results ("ASAP" Unclear, "20 January" Confirmed, about 100 ms each).
   - The browser rerun passed, and so did 3 more runs in a row with a network log on both pages. No API call failed in those runs.
2. **One translation call (Marathi preview) failed.** The app did what it is designed to do: it used the reviewed Marathi template questions, so the client would still have seen correct questions.
   - Afterwards, 3 direct calls with the same questions and 2 more browser language switches all succeeded in 1–3 s.

Around the same time, other requests from the test machine failed with connection resets (`ECONNRESET`), which suggests a local network problem. This is not proven: past server logs could not be read from the Vercel CLI.

## 7. Reliability

| Situation | What happens | How we know |
|---|---|---|
| Gemini busy or slow | Second model tried, within a 28 s budget | `gemini.test.js`; the 27 s live review above |
| Gemini down | Rules-only review with a warning; nothing Confirmed; vague words still flagged | `gemini.test.js` |
| Translation fails | Reviewed template questions in Hindi/Marathi | `translate.test.js`, local browser test, the live one-off above |
| Database not connected | Share button shows a clear message; review, brief and copy still work | `api.test.js` |
| Too many requests | 10 reviews/min per visitor; 60 reads / 30 writes per min on link routes → friendly 429 | `api.test.js` |
| Expired or unknown link | Client sees a friendly "link expired" page | `api.test.js`, browser |
| Slow network on the client page | "Loading…" at once; after 15 s an error with "Try again" | Browser (Section 1 checks) |

## 8. Real-user check, and what changed because of it

**Jay's test on his own phone (15 Dec 2026):** answering as the client, *"having to tap Save after every answer is annoying."*

**Changed after real-user phone testing:**
- **Autosave.** Each answer saves 10 seconds after the client stops typing, and when they leave the box, but only if the text changed and isn't empty. The client sees "Checking…", then the same green or amber result as before.
- **One "Send all answers" button** at the bottom (सभी जवाब भेजें / सगळी उत्तरं पाठवा) instead of a Save button under every question. It saves anything not saved yet, waits for saves already running, then shows "All done" or how many questions are still open.
- **Switching apps or closing the page** sends a waiting answer at once (fetch `keepalive`), so it isn't lost.
- **Rate limit.** Answers are never sent per keystroke, and never twice for the same text. Answering 4 questions took 5 saves, far below the limit of 30 a minute.

**Tested at 360 px, locally and on the live site: 18 checks, all passed.**
- Nothing is sent while typing or within 8 s of the last key; one save about 10 s after typing stopped ("ASAP" → amber).
- Leaving the box saves at once ("20 January" → green). Leaving it again without a change sends nothing, and an empty answer is never sent.
- "Send all answers" saved the 2 unsaved answers once each and said 1 question was still open; the waiting timers did not send them again.
- Page hidden → the waiting answer was sent at once. All answered → "All done".
- The freelancer received all 4 verified answers.
- Hindi page: the button and the thank-you message are in Hindi, and "जल्दी चाहिए" stays Unclear.
- The full English client-link flow was re-run live with autosave: vague answer seen by the freelancer after 2.4 s, confirmed after 3.9 s.

**Bugs found while testing the change, and fixed:**
- Tapping "Send all answers" first took focus from the text box. That started a save, the save disabled the button, and the tap was lost (the client would have needed to tap twice). The button now stays enabled, and "Send all" waits for any save already running.
- "New request" asked for confirmation even when the client link was already closed. It now asks only while the link is still open.

Still planned: 2–3 other people answering a client link on their own phones.

## 9. Accessibility check (axe-core, 360 px)

**How:** axe-core 4.14.1 run through Playwright (Chromium) on a 360 × 800 phone screen, rules WCAG 2.0/2.1 A and AA plus best practice. 8 screens: home, the review screen (Review, Brief, Checklist and Questions tabs, from a real AI review of a conversation), the share panel with a link created, the client page with green and amber feedback and the thank-you message, and a closed link.

**Found, and fixed:**

| Issue | Where | Fix |
|---|---|---|
| Light grey text too faint (contrast 2.6:1, needs 4.5:1) | Hints, timestamps, footer-style notes | Darker grey everywhere (contrast ≥ 4.5:1) |
| No `<main>` landmark | Home, review screen | Page content is inside `<main>` |
| Checklist and question boxes had no label | Checklist and Questions tabs | Each box is named "Checklist item N" / "Question N" |
| No top-level heading | Review screen | A heading for screen readers |
| Highlighted phrases were named differently from their visible words | Review tab (only seen with a real AI review) | The name starts with the visible words, then the field |

**Result on the live site (15 Dec 2026): 0 violations on all 8 screens.** The autosave and Section 8 checks were re-run live afterwards and still pass.

**Also added:** a footer on every screen with a link to the GitHub repo, two lines on how it works ("the AI suggests, our verifier checks every point against your exact words"), and the privacy line. It was checked at 360 px: nothing scrolls sideways. `SETUP.md` and `CLAUDE_CODE_UI_PROMPT.md` moved into `docs/`.
