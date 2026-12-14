# BriefReady – Round 3 build plan (CodeElitePune Final)

Team VanMitra · Jay Haresh Patel (solo) · Repo: github.com/jaypateljp02/briefready · Live: briefready-jaypateljp02s-projects.vercel.app

**Build window:** 13 Dec 2026, 11:59 PM IST → 16 Dec 2026, 11:59 PM IST. Do not commit product code before the window opens.
**How we are judged:** delivering EXACTLY the three improvements promised in Round 2, a reliable end-to-end workflow, stronger technical depth, usability, fixed Round 2 bugs, clear docs and testing notes.

---

## 0. Rules for the coding agent (read first)

1. **The verifier is the single source of truth.** Nothing is ever shown as Confirmed unless deterministic code (no AI) has checked it. All three improvements must keep this rule. This is our core idea; do not weaken it.
2. **Work in small steps.** After each step: `npm test` → `npm run build` → commit with a clear message → push. Deploy to Vercel at the end of each improvement, then test the live site in a real browser (desktop and phone size).
3. **Add tests for every new rule** in `test/`. Never delete existing tests.
4. **Do not add heavy dependencies.** Allowed: `@upstash/redis` (database), `qrcode` (QR on the share screen). Anything else: ask first.
5. **Keep it explainable.** Jay must explain every part to judges. Comment non-obvious logic in plain English. After each improvement, write a 5-line "How it works" summary in the commit message or `docs/`.
6. **Never commit secrets.** Keys live only in Vercel environment variables.
7. **AI disclosure:** commits may carry the Claude co-author line. The README must say Claude/Claude Code helped write the code.
8. **If something is unclear or risky, stop and ask Jay.** Do not silently change scope.

### Current architecture (Round 2)
- `src/core/rules.js`: brief fields, vague-word list, field mapping
- `src/core/verifier.js`: `normalizeWithMap`, `locateQuote`, `findVagueTerms`, `buildReview`, `toMarkdown`
- `src/core/prompt.js`: Gemini prompt + JSON schema
- `api/analyze.js`: Vercel function: rate limit → Gemini (3.1 Flash-Lite, backup 3.5 Flash-Lite) → `buildReview`
- `src/components/*`: InputPanel, ReviewPanel, HighlightedRequest, ItemList, BriefEditor, ChecklistEditor, QuestionsEditor, CopyBar

---

## 1. Improvement 1 – Client answer link (Day 1, Mon 14 Dec)

**Promise (exact words submitted):** "The freelancer sends the client a link; the client answers the questions on their phone. Every answer goes through the same verifier ("ASAP" stays Unclear, "20 January" becomes Confirmed) and the freelancer's brief fills in as answers arrive."

### Setup
- Upstash Redis is connected to the Vercel project (Storage tab). Read env vars `KV_REST_API_URL` / `KV_REST_API_TOKEN` **or** `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (support both).
- Every stored record has a **7-day expiry** (`EX 604800`).

### Data model (one Redis key per shared brief)
```
brief:<id>  →  {
  id, createdAt, title,            // title = short project name, e.g. from deliverable
  ownerTokenHash,                  // SHA-256 of a secret token only the freelancer has
  language: "en" | "hi" | "mr",    // for Improvement 3
  questions: [{ qid, field, question }],
  answers:   { [qid]: { text, status: "Confirmed"|"Unclear", reason, answeredAt } },
  closed: false
}
```
- `id`: random, unguessable, ≥ 12 URL-safe chars (`crypto.randomBytes`).
- `ownerToken`: random 24+ chars, returned once to the freelancer, stored only as a hash.
- The client never sees the original request or the freelancer's notes. Only the title and the questions.

### API routes (Vercel functions in `api/`)
| Route | Who | Does |
|---|---|---|
| `POST /api/share` `{ title, language, questions[] }` | Freelancer | Creates the record, returns `{ id, ownerToken, clientUrl }` |
| `GET /api/brief?id=` | Client | Returns title, language, questions and the client's own saved answers. No owner data |
| `POST /api/answer` `{ id, qid, text }` | Client | Runs `verifyAnswer`, saves, returns status + reason |
| `GET /api/brief?id=&token=` | Freelancer | Same, plus all answers (token checked against hash) |
| `POST /api/close` `{ id, token }` | Freelancer | Stops new answers |

All routes: input length limits (answer ≤ 500 chars), the same per-visitor rate limit, JSON errors, nothing logged.

### The answer verifier: `src/core/answers.js` (deterministic, tested)
`verifyAnswer(field, text) → { status, reason }`
- Empty, "don't know", "not sure", "?", "any", "anything" → **Unclear** ("No clear answer yet").
- Contains a vague term from the vague-word rules (incl. Hindi/Marathi after Improvement 3) and **no** concrete detail → **Unclear**, reason names the word.
- `deadline`: Confirmed only if it contains a date or a number + time unit (e.g. "20 January", "20/01/2027", "in 3 weeks", "by Friday 18 Dec"). "ASAP", "soon", "jaldi" → Unclear.
- `budget`: Confirmed only if it contains an amount (₹, Rs, $, k, lakh, digits). "tight", "cheap" → Unclear.
- `pages`: Confirmed if it names pages or a count ("Home, Menu, Contact", "5 pages").
- Other fields: Confirmed if ≥ 3 meaningful words and no unresolved vague term; else Unclear.
- The answer text itself is the "quote", so click-to-source shows "Client answer: …".

Tests: at least 12 cases covering each rule above, in English first (Hindi/Marathi added on Day 3).

### UI
**Freelancer (ReviewPanel → Questions tab):**
- Button **"Send to client"** → calls `/api/share` → shows the client link, a **QR code**, a "Copy link" button and a "Share on WhatsApp" button (`https://wa.me/?text=` + encoded message with the link).
- Saves `{ id, ownerToken }` in `localStorage` (try/catch) so a refresh keeps the connection.
- **Live updates:** polls `GET /api/brief?id&token` every 4 seconds while the tab is visible. Each new answer:
  - updates the matching Brief field (Confirmed → fills the value; Unclear → stays "To be confirmed", shows the client's words),
  - flips the field's colour from amber to green with a short highlight,
  - shows "Answered by client · 2 min ago".
- A progress line: "Client answered 4 of 7 · 3 confirmed".
- The copied Markdown includes client answers, marked "(client answer)".

**Client page (`/?c=<id>`, mobile-first):**
- Title: "Questions about your project: <title>". One card per question with a text box and a "Save" button.
- After saving: a green tick "Clear, thank you", or amber "Could you be more specific? e.g. an exact date" (the reason from `verifyAnswer`).
- Privacy line: "Your answers are shared only with the person who sent this link and are deleted automatically after 7 days."
- Works without login. Large tap targets. Works on a 360px-wide screen.

### Done when
- [ ] Judge can: paste request → Questions tab → Send to client → scan QR on phone → answer → see the brief turn green on the laptop within ~5 s.
- [ ] Vague answers stay Unclear with a helpful reason; concrete ones become Confirmed.
- [ ] Wrong token cannot read answers; unknown id shows a friendly "link expired" page.
- [ ] Records expire after 7 days.
- [ ] Tests pass; deployed; checked on a real phone.

---

## 2. Improvement 2 – Conversation and scope-change tracking (Day 2, Tue 15 Dec)

**Promise:** "Paste a whole WhatsApp or email thread instead of one message. BriefReady tracks each requirement across messages and shows what was added, changed or contradicted later, and in which message."

### Input
- InputPanel gets a toggle: **Single message | Conversation**.
- `src/core/thread.js` → `parseThread(text) → [{ index, author, time, text, start, end }]`, where `start`/`end` are offsets into the full pasted text (needed for highlighting).
  - WhatsApp Android: `12/12/26, 10:15 pm - Name: message`
  - WhatsApp iOS: `[12/12/26, 10:15:30 PM] Name: message`
  - Multi-line messages: lines without a header belong to the previous message.
  - Email: split on `From:` headers / `On … wrote:` lines.
  - Fallback: blocks separated by a blank line or `---`.
- Max 60 messages / 12,000 characters; show a clear message if longer.

### AI step
- Same Gemini call, but the prompt lists messages as `[M1] (Name, time) text`, and each item must include `"message": <number>` plus an exact quote **from that message**.
- Add to the schema: `message` (integer) and optional `relation`: `"new" | "changes" | "contradicts"` with `relatesTo` (message number).

### Verifier additions (deterministic)
- Quote check per message: the quote must be found **inside that message's span**, otherwise downgraded as today.
- **Change detection by code**, not trusted from the AI. For each field, order verified items by message:
  - first appearance after message 1 → **Added later (M5)**
  - same field, different value later → **Changed: "₹10,000" (M2) → "₹15,000" (M6)**
  - AI says `contradicts` → shown as **Contradiction** only if both quotes verify; else ignored.
- The brief uses the **latest** verified value per field and keeps the history.

### UI
- **Timeline view:** each message as a card (author, time), its items listed under it with badges: New · Added later · Changed · Contradiction.
- A **"Scope changes" summary** at the top: "3 changes after the first message: budget raised, 1 page added, deadline moved". Clicking jumps to the message (click-to-source across the thread).
- The Brief field shows its history on hover/tap: "₹10,000 → ₹15,000 (M6)".
- Markdown export includes a "Scope changes" section.
- Add 2 sample threads to `samples.js`: a bakery WhatsApp thread (budget 10k → 15k, a gallery page added, deadline moved) and an internship-style thread (manager adds features mid-way).

### Done when
- [ ] Both WhatsApp formats and email parse correctly (tests with real-looking exports).
- [ ] Added / Changed / Contradiction detected by code, each with its message number.
- [ ] Brief uses the latest value; history visible.
- [ ] Tests pass; deployed; checked live.

---

## 3. Improvement 3 – Hindi, Marathi and Hinglish support (Day 3, Wed 16 Dec, morning)

**Promise:** "Vague-word rules and questions for Indian-language requests (e.g. "jaldi", "sasta", "simple sa"), quote matching that works across scripts, and the option to send client questions in the client's language."

### 3a. Fix quote matching for Devanagari (critical bug found in review)
- In `normalizeWithMap`, the word-character test `/[\p{L}\p{N}₹$€£%]/u` **drops combining marks** (matras ा ि ी ु े ो ं ्, `\p{M}`), so Hindi/Marathi words get split. Change to include `\p{M}`.
- Same fix in `findVagueTerms` lookarounds: `(?<![\p{L}\p{M}\p{N}])` and `(?![\p{L}\p{M}\p{N}])`.
- Treat `।` and `॥` as punctuation. Normalise Devanagari digits ०-९ to 0-9 for deadline/budget checks.
- Tests: Hindi quote found with matras; Marathi quote found; mixed Roman + Devanagari text; highlight positions exact.

### 3b. Vague-word rules for Indian languages (rules.js)
Each with a field mapping and a question. Starting list (Jay to review the spelling and meaning):
| Meaning | Hinglish (Roman) | Hindi | Marathi | Field |
|---|---|---|---|---|
| quickly / soon | jaldi, jldi, jaldi se, turant, abhi | जल्दी, जल्द, तुरंत | लवकर, लगेच, ताबडतोब | deadline |
| cheap / low budget | sasta, kam budget, budget kam, kam paise | सस्ता, कम बजट | स्वस्त, कमी बजेट | budget |
| simple / basic | simple sa, basic sa, normal sa | सिंपल, साधारण | साधं, सोपं | design |
| good-looking / nice | accha sa, badhiya, mast, sundar | अच्छा, बढ़िया, सुंदर | छान, भारी, सुंदर | design |
| some / a few | kuch, thoda, thode | कुछ, थोड़ा, थोड़े | काही, थोडं, थोडे | other |
| etc. | vagaira, aadi | वगैरह, आदि | वगैरे, इत्यादी | other |
| like (reference) | jaisa, jaise | जैसा, जैसे | सारखं, सारखे | design |

### 3c. Language detection + prompt
- `detectLanguage(text)`: Devanagari share + a Marathi marker list (आहे, पाहिजे, करायचं, लवकर) vs Hindi markers (है, चाहिए, करना) + a Hinglish marker list (hai, chahiye, karna, bhai). Show "Detected: Hinglish" on the review.
- Prompt: "The request may be in Hindi, Marathi, Hinglish or English. Copy quotes exactly in the original script. Write item text in English."

### 3d. Client questions in the client's language
- A language selector on the Questions tab and the share screen: **English · हिंदी · मराठी**.
- Template questions for every brief field and vague term: hand-written in all 3 languages in `src/core/i18n.js` (Jay checks Hindi and Marathi).
- AI-written questions: translated by one Gemini call (`POST /api/translate`), with a fallback to the template questions if it fails.
- The client page (Improvement 1) shows its labels and questions in the chosen language. `verifyAnswer` understands Hindi/Marathi vague words and Devanagari digits.

### Done when
- [ ] Hindi, Marathi and Hinglish samples give correct highlights and vague-word flags.
- [ ] A client can receive and answer questions in Hindi or Marathi; vague answers ("जल्दी") stay Unclear.
- [ ] Tests for every rule above pass; deployed; checked live.

---

## 4. Round 2 fixes and polish (Day 3, afternoon, only after 1–3 work)

- [ ] "New request" → offer **"Edit request"** that keeps the text.
- [ ] The copy bar must not cover content on mobile.
- [ ] Brief edits should update the field status (a manually filled field becomes "Confirmed (edited by you)").
- [ ] Apply the "fast" fix from `briefready-eval.zip` (`fast: "other"` + its test) if not done.
- [ ] Add the page title/description meta tags for link previews.
- [ ] Loading text: "Usually takes 2–5 seconds".

---

## 5. Testing notes (required in the final submission)

Create `TESTING.md` with real results:
1. `npm test`: number of tests, all passing.
2. **Accuracy evaluation:** run `node eval/run-eval.mjs` (from `briefready-eval.zip`) against the live app. Add 3 Hindi/Marathi/Hinglish cases and 2 thread cases to `eval/cases.json`. Report: field accuracy, wrongly confirmed (target 0), quotes matching (target 100%).
3. **Answer verifier table:** 15 sample answers → expected vs actual status.
4. **Browser checks:** desktop + 360px phone for: single request, thread, share link, client answering, language switch. Note any failures and fixes.
5. **Real-user check (if possible):** 2–3 people answer a client link on their own phones; 1–2 quotes of feedback and what was changed because of it.
6. **Reliability:** behaviour when Gemini is busy (fallback), when Redis is unavailable (share button shows a clear error; the rest still works), rate limit.

---

## 6. Documentation to update

- `README.md`: new features, architecture diagram (add Redis + new routes), how each improvement works, privacy (7-day deletion), AI disclosure, links.
- `TESTING.md`: as above.
- `docs/ROUND3_CHANGES.md`: what was delivered vs promised, any changes and why, known limitations.
- Jay updates the project PDF with Claude (chat) using these files.

---

## 7. Final submission checklist (16 Dec, before 11:59 PM; aim for 9 PM)

- [ ] Live link works in incognito on laptop and phone
- [ ] Repo public, README updated
- [ ] Updated PDF on Drive, "Anyone with the link" viewer
- [ ] Completed-improvements list (each of the 3, matching the promises word for word)
- [ ] Technical details, testing notes, contributions (solo: Jay, with disclosed AI assistance)
- [ ] **No deploys after submitting**
- [ ] After judging: rotate the Gemini key

---

## 8. Online judging – the app must demo itself

The hackathon is fully online. Judges open the link alone, with no one to guide them, usually on a laptop and often without picking up a phone. Build for that:

- [ ] **"Try it in 1 minute" box** on the home page with 3 numbered steps and one-click samples: English request, Hinglish WhatsApp thread, Marathi request.
- [ ] **"Open client view in a new tab"** button next to the QR code, so a judge on one laptop can answer as the client in tab 2 and watch tab 1 turn green live. This is essential: many judges won't scan a QR.
- [ ] Clear empty and error states everywhere (expired link, AI busy, database down), never a blank screen.
- [ ] Record a **2–3 minute demo video** (screen recording with voice, following the script below). Upload it to YouTube as **unlisted** or to Drive as "Anyone with the link". Put the link in the README, the PDF and the submission form, even if not required. It's a backup if anything breaks during judging.
- [ ] Be ready for a possible **online call** (Google Meet / Zoom): judges may ask Jay to share his screen, demo a feature, or explain the code. Practise the script and the 4 key answers in `docs/JUDGE_QA.md` (how the verifier works, what happens if Gemini fails, why answers are trusted, what AI wrote vs Jay).

## 9. 2-minute demo script (for judges / video)

1. Paste a messy Hinglish WhatsApp thread → Conversation mode.
2. Show highlights, Unclear words ("jaldi", "sasta"), and **Scope changes**: "budget changed in M6, gallery added in M5".
3. Questions tab → choose **मराठी** → Send to client → show QR.
4. Answer on a phone: "jaldi" → stays amber with a hint; then "20 January" → turns **green live** on the laptop.
5. Copy the final brief. Close with: "The AI suggests; our verifier decides. Nothing is confirmed without proof, in any language, at any point in the conversation."
