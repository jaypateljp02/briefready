Build the frontend for BriefReady in this Vite + React + Tailwind project.

IMPORTANT: Do not change anything in `src/core/` or `api/`. They are finished and tested (`npm test`). Only use their exports.

## What the app does
A user pastes a vague project request. The app calls `POST /api/analyze` with `{ "request": text }` and gets back a review object:

```
{
  request, mode: "ai+rules" | "rules-only", warning: string|null,
  items: [{ field, text, label: "Confirmed"|"Unclear"|"Missing", quote, span: {start,end}|null, note, source }],
  vagueTerms: [{ term, text, start, end, question, field }],
  fields: [{ id, label, status, value }],      // value is "To be confirmed" unless Confirmed
  checklist: [{ text, status }],
  questions: [{ priority, question, field }],
  counts: { confirmed, unclear, missing, unverified }
}
```

Helpers you can import from `src/core/verifier.js`: `toMarkdown(review)`, `questionsToText(review)`.
Samples: `SAMPLES` from `src/core/samples.js` (array of `{ name, text }`).
Limit: `MAX_INPUT_CHARS` from `src/core/rules.js`.

## Screens (single page, no login, no router)

### 1. Input
- Title "BriefReady" + one line: "Paste a client request. Get a draft brief that separates what's confirmed from what's unclear or missing — without guessing."
- Large textarea, character counter against MAX_INPUT_CHARS.
- "Try an example" buttons, one per SAMPLE, that fill the textarea.
- Privacy note under the box: "Your text is sent to an AI model for analysis and is not stored. Remove phone numbers, emails or prices you don't want to share."
- "Review request" button. Disabled when empty. Show a loading state ("Reviewing…") while waiting.
- Show API errors in a red message box.

### 2. Review (shown after a result arrives, below or replacing the input with a "New request" button)
Top: summary chips "X confirmed · Y unclear · Z missing". If `warning` is set, show a yellow banner with it. If `counts.unverified > 0`, show a small note: "N AI suggestions were downgraded because their quote was not found in the request."

Two-column layout on desktop, stacked on mobile:

**Left: Original request**
- Show `request` text with highlights using item spans: green background = Confirmed, amber = Unclear. Underline vague terms (`vagueTerms`) with a dotted amber underline.
- Click-to-source: clicking an item on the right scrolls to and briefly flashes its span on the left. Clicking a highlight on the left scrolls to its item on the right.

**Right: tabs — Review | Brief | Checklist | Questions**

- **Review**: items grouped under Confirmed, Unclear, Missing. Each card shows a text label badge (word + colour, never colour alone), the item text, the quote in quotation marks, and the note in small grey text.
- **Brief**: one editable input per `fields` entry (label + value). Values that are "To be confirmed" get an amber outline. Edits are kept in React state.
- **Checklist**: editable list with checkboxes; user can edit text, delete an item, and add a new one.
- **Questions**: editable numbered list; user can edit, delete, move up/down, and add. Button "Copy questions" copies them as a numbered plain-text list.

Bottom bar: "Copy full brief (Markdown)" → builds an updated review object from the edited state (fields, checklist, questions) and copies `toMarkdown(updatedReview)`. Show a "Copied!" toast. Use `navigator.clipboard.writeText` with a textarea fallback.

## Style & quality
- Tailwind only, clean neutral design, readable on mobile.
- Accessible: real buttons, labels on inputs, focus outlines, aria-live for the loading and copied messages.
- Split into small components in `src/components/` (InputPanel, ReviewPanel, HighlightedRequest, ItemList, BriefEditor, ChecklistEditor, QuestionsEditor, CopyBar).
- No extra npm packages.

After building, run `npm run build` and fix any errors.
