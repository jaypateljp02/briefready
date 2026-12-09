# BriefReady

Paste a vague client request. Get a draft project brief that separates what is **confirmed** from what is **unclear** or **missing**, without guessing.

**Live app:** https://briefready-jaypateljp02s-projects.vercel.app

## What it does

Freelancers and agencies often get requests like *"Need a modern website quickly, budget is tight."* BriefReady turns that into:

- **Review**: every detail labelled Confirmed, Unclear or Missing, with the exact quote from the request
- **Brief**: an editable draft brief where only confirmed details are filled in and everything else says "To be confirmed"
- **Checklist**: an editable list of what still needs to be settled
- **Questions**: up to 8 prioritised questions to send back to the client
- **Click-to-source**: click any highlighted phrase to jump to its review item, or click an item to see where it came from
- **Copy as Markdown**: export the edited brief in one click

## The core rule: the AI proposes, the code verifies

The AI (Google Gemini) only *suggests* items. Plain JavaScript in `src/core/verifier.js` then decides what counts as Confirmed:

1. **Quote check.** Every AI item must quote the original request. The quote is matched ignoring case, punctuation and extra spaces. If the quote is not found, the item can **never** be Confirmed.
2. **Vague-word downgrade.** A "Confirmed" deadline or budget whose only evidence is a vague word (e.g. "quickly", "affordable") is downgraded to Unclear.
3. **Vague-word rules.** Fixed rules flag about 35 vague words and phrases even if the AI missed them.
4. **Missing fields.** Every required brief field the request never mentions is added as Missing.
5. **Fallback.** If Google reports high demand or times out, the API retries on a second Gemini model within a 28-second budget. If every attempt fails, the app still returns a rule-only review with a warning, so it never breaks.

This also protects against prompt injection: text inside a request cannot make the AI create Confirmed items, because confirmation depends on the verifier, not the model.

## Architecture

```
Browser (React + Tailwind)
   │  POST /api/analyze { request }
   ▼
api/analyze.js  (Vercel serverless function)
   ├─ calls Gemini with a strict JSON schema, temperature 0
   └─ runs the result through buildReview() in src/core/verifier.js
   ▼
Review JSON: items, fields, checklist, questions, counts, spans
```

| Path | Purpose |
|---|---|
| `api/analyze.js` | Serverless function: Gemini call, model fallback, rate limit, rule-only fallback |
| `src/core/verifier.js` | Quote matching, vague-word detection, brief, checklist, questions, Markdown |
| `src/core/rules.js` | Brief fields and vague-word list |
| `src/core/prompt.js` | Gemini prompt and response schema |
| `src/core/samples.js` | Example requests for the demo buttons |
| `src/components/` | UI: input panel, highlighted request, review tabs, editors, copy bar |
| `test/verifier.test.js` | 11 tests for the verifier |

Nothing is stored. Each request exists only for the duration of one API call.

## Run it locally

Requires Node 20+.

```bash
npm install
npm test          # 11 tests, should all pass
npm run dev       # UI at http://localhost:5173
```

The `/api/analyze` function runs on Vercel. To run it locally as well:

```bash
npx vercel login
npx vercel dev
```

Set `GEMINI_API_KEY` in your environment (or in Vercel → Settings → Environment Variables). By default the API uses `gemini-3.1-flash-lite` and falls back to `gemini-3.5-flash-lite`; set `GEMINI_MODEL` to force a single model.

The API allows 10 requests per minute per visitor to protect the Gemini quota.

## AI disclosure

- **In the product:** Google Gemini (`gemini-3.1-flash-lite`, with `gemini-3.5-flash-lite` as fallback) proposes review items and questions. Its output is always checked by the rule-based verifier before anything is shown as Confirmed.
- **In development:** Claude (Anthropic) helped write the verifier core, the API function, the tests and the React frontend. All code was reviewed, tested, and run in a browser before release.
