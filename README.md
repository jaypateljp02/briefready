# BriefReady

Paste a vague client request, or a whole WhatsApp or email thread. Get a draft project brief that separates what is **confirmed** from what is **unclear** or **missing**, without guessing. Then send your client a link to answer the open questions in English, Hindi or Marathi, and watch the brief fill in live.

**Live app:** https://briefready-jaypateljp02s-projects.vercel.app
**Team:** VanMitra · Jay Haresh Patel (solo), CodeElitePune Final (Round 3)

> **Try it in 1 minute:** open the live app and click one of the green sample buttons (English request, Hinglish WhatsApp chat, Marathi request). Then open the **Questions** tab, click **Send to client** and **Open client view**, and answer as the client in the new tab.

## What it does

Freelancers and agencies often get requests like *"Need a modern website quickly, budget is tight"* or *"Bhai website chahiye, jaldi, sasta rakhna"*. BriefReady turns them into:

- **Review**: every detail labelled Confirmed, Unclear or Missing, with the client's exact words highlighted in the request
- **Brief**: an editable draft brief; only confirmed details are filled in, everything else says "To be confirmed"
- **Checklist** and **Questions**: what still needs settling, and prioritised questions for the client
- **Copy as Markdown**: the whole brief in one click

## Round 3: the 3 improvements promised in Round 2

### 1. Client answer link
On the Questions tab, **Send to client** creates a private link (QR code, Copy link, Share on WhatsApp, **Open client view**). The client answers on their phone with no login; answers save themselves when the client pauses or leaves the box, and one "Send all answers" button finishes. Each answer is checked by the same rules as the request: "ASAP" stays Unclear with a hint, while "20 January" is Confirmed. Confirmed answers appear in the freelancer's Brief within about 4 seconds, with a green flash and "Answered by client". The freelancer can stop accepting answers at any time. Links expire after 7 days.

### 2. Conversation and scope-change tracking
Switch to **Conversation** and paste a WhatsApp export or email thread. BriefReady splits it into messages and tracks each requirement across them. A **Scope changes** panel lists what was *added later*, what *changed* (e.g. "Budget ₹10,000 (M2) → ₹15,000 (M5)") and any *contradictions* ("we don't need online ordering" vs "we do need online ordering"). Click a change to jump to the message. The Brief shows each field's history, and the copied Markdown has a Scope changes section.

### 3. Hindi, Marathi and Hinglish
- Requests in Hindi, Marathi, Hinglish or a mix are detected automatically, and quotes in Devanagari are matched exactly.
- Indian vague words ("jaldi", "sasta", "लवकर", "जल्दी", "simple sa"…) are flagged as Unclear.
- The client link can be sent in **English · हिंदी · मराठी**. The client page and the questions appear in that language, and Hindi/Marathi answers ("15 जनवरी", "दहा दिवसात", "2 lakh") are checked as well.
- Hindi/Marathi text was reviewed in two passes: Claude (chat) checked every row and proposed corrections; Jay read and approved all of them. (`docs/LANGUAGE_REVIEW.md`)

Details of what changed and why: `docs/ROUND3_CHANGES.md`. Testing: `TESTING.md`.

## The core rule: the AI proposes, the code verifies

The AI (Google Gemini) only *suggests*. Plain JavaScript decides, and it does so for requests, conversations, client answers and translations alike.

1. **Quote check.** Every AI item must quote the client's text. The quote is matched ignoring case, punctuation and spaces (including Hindi/Marathi vowel signs). If it isn't found, the item can **never** be Confirmed.
2. **Vague words.** Fixed rules flag vague words in English, Hinglish, Hindi and Marathi, even if the AI missed them, and downgrade a deadline or budget that rests only on a vague word.
3. **Missing fields.** Every required brief field that is never mentioned is added as Missing.
4. **Scope changes** (added later, changed, removed, contradiction) are decided by code from the message order. "Removed" needs a removal word and a key word shared with the earlier item. Contradictions suggested by the AI are accepted only if both quotes are found.
5. **Client answers** are checked on the server by `src/core/answers.js`: a deadline needs a date, a budget needs an amount, and pages need names or a number.
6. **Translations** of AI-written questions are accepted only if every quoted client word is unchanged. Otherwise a reviewed, hand-written template is used.
7. **Fallback.** If Gemini is busy or slow, a second model is tried within a 28-second budget. If everything fails, the app returns a rules-only review with a warning, so it never breaks.

This also protects against prompt injection: text inside a request cannot make anything Confirmed, because the verifier decides, not the model.

## Measured accuracy

`node eval/run-eval.mjs` runs 18 hand-labelled requests against the live app: real job posts, the samples, edge cases including a prompt injection, Hindi/Marathi/Hinglish requests and conversations. Results from 15 Dec 2026:

| Measure | Result |
|---|---|
| Brief-field statuses matching the hand-checked label | 125 / 126 (99%) |
| Fields wrongly shown as Confirmed | **0** |
| Highlighted quotes matching the original text exactly | 101 / 101 |
| Language detected correctly | 6 / 6 |
| Expected scope changes found in conversations | 8 / 8 |

Rules alone, without the AI, score 53%, also with 0 wrongly confirmed: the AI finds more, and the verifier keeps it honest. Details and the disagreements are in `TESTING.md`.

## Architecture

```
Browser (React 19 + Tailwind)                         Client's phone
   │                                                     │  /?c=<id>
   │ POST /api/analyze  { request, mode }                │  GET  /api/brief?id
   │ POST /api/translate { lang, texts }                 │  POST /api/answer
   │ POST /api/share  ·  GET /api/brief?id&token         │
   │ POST /api/close                                     │
   ▼                                                     ▼
Vercel functions (Mumbai, bom1) ─────────────────────────────
   ├─ api/analyze.js   → Gemini (JSON schema, temperature 0) → buildReview()
   ├─ api/translate.js → Gemini → checked in the browser (questionLang.js)
   ├─ api/share.js, brief.js, answer.js, close.js → Upstash Redis (Mumbai)
   │      answer.js runs verifyAnswer() on every answer (no AI)
   └─ api/_lib/: gemini.js (retry + fallback model), store.js (Redis), http.js (rate limits)
```

| Path | Purpose |
|---|---|
| `src/core/verifier.js` | Quote matching, vague words, brief, checklist, questions, Markdown |
| `src/core/answers.js` | Checks client answers (dates, amounts, pages; English, Hindi, Marathi, Hinglish) |
| `src/core/thread.js`, `scope.js` | Splitting conversations into messages; added / changed / contradiction rules |
| `src/core/language.js` | Language detection (no AI) |
| `src/core/i18n.js`, `questionLang.js` | Client page text and questions in Hindi/Marathi; translation checks |
| `src/core/clientAnswers.js` | Merging verified answers into the brief (the freelancer's own edits win) |
| `src/core/rules.js`, `prompt.js`, `samples.js` | Fields and vague words, Gemini prompts, demo samples |
| `api/` | The 6 Vercel functions above |
| `src/components/` | Input, review, brief, share panel, scope changes, timeline, client page |
| `test/` | 130 automated tests (`npm test`) |

## Privacy

- **Requests are not stored.** The text is sent to Gemini for analysis and then discarded. The last review stays only in your browser until you click "New request".
- **Client links** store only the project title, the questions and the client's answers, in Upstash Redis (Mumbai region). They are **deleted automatically after 7 days**, and the freelancer can stop accepting answers at any time. The original request and the freelancer's notes are never stored on the server.
- Link ids are random and unguessable. The freelancer's view needs a secret token, of which only a SHA-256 hash is stored.
- Rate limits: 10 reviews per minute per visitor, plus 60 reads and 30 writes per minute for the link routes.

## Run it locally

Requires Node 20+.

```bash
npm install
npm test          # 130 tests
npm run dev       # UI at http://localhost:5173
```

The API functions run on Vercel (`npx vercel dev` to run them locally). Environment variables, set in Vercel and never committed:
- `GEMINI_API_KEY`: needed for AI reviews and translations. Without it, reviews are rules-only and questions use the templates.
- `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`): needed for client links. Without them, the share button shows a clear error and everything else works.

## AI disclosure

- **In the product:** Google Gemini (`gemini-3.1-flash-lite`, with `gemini-3.5-flash-lite` as fallback) proposes review items and questions and translates AI-written questions. Its output is always checked by deterministic code before anything is shown as Confirmed or sent to a client.
- **In development:** Claude (Anthropic), via Claude Code, wrote most of the code together with Jay: the verifier, the API functions, the tests and the React frontend. Commits carry a Claude co-author line. Jay chose the product and the 3 improvements, reviewed and approved the design choices, reviewed the code, and tested the app in a browser before each release.
- **Claude (chat)** helped with planning, the language review and the project PDF. Hindi/Marathi text was reviewed in two passes: Claude (chat) checked every row and proposed corrections; Jay read and approved all of them.
