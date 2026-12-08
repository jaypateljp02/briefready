# BriefReady – build guide (Round 2)

Build window: Mon 7 Dec 10:00 AM → Thu 10 Dec 10:00 AM IST.
Commit after every step so the judges see real progress in your history.

## Step 1 – Create the project (laptop, ~10 min)

```bash
npm create vite@latest briefready -- --template react
cd briefready
npm install
npm install tailwindcss @tailwindcss/vite
```

Edit `vite.config.js`:

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({ plugins: [react(), tailwindcss()] });
```

Replace everything in `src/index.css` with:

```css
@import "tailwindcss";
```

Check `package.json` has `"type": "module"` (Vite adds it). Add a test script:

```json
"scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview", "test": "node --test" }
```

```bash
git init
git add .
git commit -m "Set up Vite + React + Tailwind"
```

## Step 2 – Add the core files from this zip

Copy these into the project, keeping the folders:

```
api/analyze.js            Vercel function: calls Gemini, then the verifier
src/core/rules.js         brief fields + vague-word list
src/core/verifier.js      quote check, vague words, missing fields, brief, questions, Markdown
src/core/prompt.js        Gemini prompt + JSON schema
src/core/samples.js       example requests for the demo buttons
test/verifier.test.js     11 tests
```

```bash
npm test          # should say: pass 11, fail 0
git add .
git commit -m "Add verifier core, Gemini API function and tests"
```

## Step 3 – GitHub + Vercel (~10 min)

1. Create a **public** repo on GitHub called `briefready`, then:
   ```bash
   git remote add origin https://github.com/jaypateljp02/briefready.git
   git branch -M main
   git push -u origin main
   ```
2. Vercel → Add New → Project → import `briefready`. Framework: Vite.
3. Settings → Environment Variables → add `GEMINI_API_KEY` = your key. Redeploy.
4. Test the API from any terminal:
   ```bash
   curl -X POST https://YOUR-APP.vercel.app/api/analyze -H "Content-Type: application/json" -d "{\"request\":\"Need a modern website quickly\"}"
   ```
   You should get JSON with `items`, `fields`, `checklist`, `questions`.

Local testing of the API: `npx vercel dev` (after `npx vercel login`). With 4 GB RAM, it is often easier to just push and test on the Vercel preview link.

## Step 4 – Build the UI with Claude Code

Open Claude Code in the project folder and paste the prompt in `CLAUDE_CODE_UI_PROMPT.md`.
Commit after each working piece (input screen, review panel, editing, copy).

## Step 5 – Before submitting

- Open the live link in an incognito window and run all 4 samples.
- Paste each of the 9 job posts from the PDF and note results for your accuracy table.
- Write the README (what it does, how to run, architecture, AI disclosure).

## How the core works (be ready to explain this to judges)

1. `api/analyze.js` sends the request to Gemini with a strict JSON schema (temperature 0).
2. `buildReview()` in `verifier.js` then:
   - finds each AI quote in the original text (ignoring case, punctuation and extra spaces);
     **no match → the item can never be Confirmed**;
   - downgrades a "Confirmed" deadline or budget whose only evidence is a vague word like "quickly";
   - flags vague words with fixed rules, even if the AI missed them;
   - adds every required field the request never mentions as Missing;
   - builds the brief from Confirmed items only ("To be confirmed" everywhere else),
     the checklist, and up to 8 prioritised client questions.
3. If Gemini fails twice, the API still returns a rule-only review with a warning.
4. Every Confirmed/Unclear item carries `span: {start, end}` – its exact position in the
   original text – which powers click-to-source highlighting.
