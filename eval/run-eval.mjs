// Measured-accuracy evaluation for BriefReady.
//
//   node eval/run-eval.mjs                 -> tests the live app (AI + rules)
//   node eval/run-eval.mjs --url <base>    -> tests another deployment
//   node eval/run-eval.mjs --rules         -> rules only, offline (no AI), as a baseline
//
// For every request in eval/cases.json it compares the status BriefReady gives each
// brief field with the hand-checked expected status, and writes eval/results-<mode>.md.
// Round 3: conversation cases ("mode": "thread") are sent as conversations and also
// checked for the expected scope changes; cases with "language" check language detection.

import { readFileSync, writeFileSync } from "node:fs";
import { buildReview } from "../src/core/verifier.js";
import { parseThread } from "../src/core/thread.js";

const args = process.argv.slice(2);
const RULES_ONLY = args.includes("--rules");
const urlArg = args.indexOf("--url");
const BASE = urlArg >= 0 ? args[urlArg + 1] : "https://briefready-jaypateljp02s-projects.vercel.app";
const GAP_MS = 7000; // stay under the per-visitor rate limit (10 reviews a minute)

const { fields: FIELDS, cases } = JSON.parse(readFileSync(new URL("./cases.json", import.meta.url), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function analyse(text, mode = "single") {
  if (RULES_ONLY) return { review: buildReview(text, null, mode === "thread" ? { messages: parseThread(text) } : {}), ms: 0 };
  for (let attempt = 1; attempt <= 3; attempt++) {
    const t0 = Date.now();
    const res = await fetch(`${BASE}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request: text, mode }),
    });
    if (res.status === 429) {
      console.log("  rate limited, waiting 61 s…");
      await sleep(61000);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return { review: await res.json(), ms: Date.now() - t0 };
  }
  throw new Error("Rate limited 3 times");
}

const rows = [];
let agree = 0, total = 0, wrongConfirmed = 0, quotesChecked = 0, quotesBad = 0, aiRuns = 0, downgraded = 0;
let langChecked = 0, langRight = 0, changesExpected = 0, changesFound = 0, changesExtra = 0;
const misses = [];
const times = [];

for (const [i, c] of cases.entries()) {
  if (i > 0 && !RULES_ONLY) await sleep(GAP_MS);
  process.stdout.write(`${i + 1}/${cases.length} ${c.id} … `);
  const { review, ms } = await analyse(c.text, c.mode);
  if (review.mode === "ai+rules") aiRuns++;
  if (!RULES_ONLY) times.push(ms);
  downgraded += review.counts?.unverified || 0;

  let caseAgree = 0;
  const wrongHere = [];
  for (const f of FIELDS) {
    const expected = [].concat(c.expected[f]);
    const got = review.fields.find((x) => x.id === f)?.status || "Missing";
    total++;
    if (expected.includes(got)) {
      agree++;
      caseAgree++;
    } else {
      misses.push(`${c.id} · ${f}: expected ${expected.join(" or ")}, got ${got}`);
      if (got === "Confirmed") {
        wrongConfirmed++;
        wrongHere.push(f);
      }
    }
  }
  for (const it of review.items) {
    if (!it.span) continue;
    quotesChecked++;
    if (c.text.slice(it.span.start, it.span.end) !== it.quote) quotesBad++;
  }

  // Language detection (Round 3).
  let lang = "";
  if (c.language) {
    langChecked++;
    const right = review.language === c.language;
    if (right) langRight++;
    else misses.push(`${c.id} · language: expected ${c.language}, got ${review.language}`);
    lang = `${review.language}${right ? "" : " ✗"}`;
  }

  // Scope changes (Round 3): each expected { type, field, message } must be found.
  let scope = "";
  if (c.expectedChanges) {
    const got = review.changes || [];
    const key = (x) => `${x.type} ${x.field} M${x.message}`;
    const found = c.expectedChanges.filter((e) => got.some((g) => key(g) === key(e)));
    const extra = got.filter((g) => !c.expectedChanges.some((e) => key(e) === key(g)));
    changesExpected += c.expectedChanges.length;
    changesFound += found.length;
    changesExtra += extra.length;
    for (const e of c.expectedChanges) if (!found.includes(e)) misses.push(`${c.id} · scope change not found: ${key(e)}`);
    for (const g of extra) misses.push(`${c.id} · extra scope change (not in the labels): ${key(g)}`);
    scope = `${found.length} / ${c.expectedChanges.length}${extra.length ? ` (+${extra.length} extra)` : ""}`;
  }

  rows.push({ id: c.id, mode: review.mode, ms, caseAgree, wrongHere, counts: review.counts, warning: review.warning, lang, scope });
  console.log(`${caseAgree}/${FIELDS.length} fields${wrongHere.length ? `, WRONGLY CONFIRMED: ${wrongHere.join(", ")}` : ""}${scope ? `, scope ${scope}` : ""}${lang ? `, lang ${lang}` : ""}${review.warning ? ` (${review.warning})` : ""}`);
}

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "n/a");
const median = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : 0);
const mode = RULES_ONLY ? "rules-only baseline (no AI)" : `live app, ${BASE}`;
const count = (prefix) => cases.filter((c) => c.id.startsWith(prefix)).length;

const md = [
  `## Measured accuracy (${mode})`,
  "",
  `Run on ${new Date().toISOString().slice(0, 10)} against ${cases.length} requests: ${count("post-")} real public job posts, ${count("sample-")} in-app samples, ${count("edge-")} written edge cases (one-liner, Hinglish, logo, prompt injection, online store, clinic app), ${count("lang-")} Hindi/Marathi/Hinglish requests and ${count("thread-")} conversations (Round 3). Each of ${FIELDS.length} brief fields has a hand-checked expected status; where a request is genuinely ambiguous, more than one status is accepted. Conversations are also checked for their expected scope changes.`,
  "",
  "| Measure | Result |",
  "| --- | --- |",
  `| Field statuses matching the expected label | ${agree} / ${total} (${pct(agree, total)}) |`,
  `| Fields wrongly shown as Confirmed | ${wrongConfirmed} |`,
  `| Highlighted quotes that match the original text exactly | ${quotesChecked - quotesBad} / ${quotesChecked} |`,
  `| AI suggestions downgraded by the quote check | ${downgraded} |`,
  langChecked ? `| Language detected correctly | ${langRight} / ${langChecked} |` : null,
  changesExpected ? `| Expected scope changes found (type, field and message) | ${changesFound} / ${changesExpected}${changesExtra ? ` (+${changesExtra} not in the labels)` : ""} |` : null,
  RULES_ONLY ? null : `| Requests answered with AI (no fallback) | ${aiRuns} / ${cases.length} |`,
  RULES_ONLY ? null : `| Median response time | ${(median(times) / 1000).toFixed(1)} s |`,
  "",
  "| Request | Fields correct | Wrongly confirmed | Confirmed / Unclear / Missing | Language | Scope changes |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => `| ${r.id} | ${r.caseAgree} / ${FIELDS.length} | ${r.wrongHere.join(", ") || "none"} | ${r.counts.confirmed} / ${r.counts.unclear} / ${r.counts.missing} | ${r.lang || "–"} | ${r.scope || "–"} |`),
  "",
  misses.length ? "**Where it disagreed with the labels:**\n\n" + misses.map((m) => `- ${m}`).join("\n") : "No disagreements.",
  "",
].filter((l) => l !== null).join("\n");

const out = new URL(`./results-${RULES_ONLY ? "rules" : "live"}.md`, import.meta.url);
writeFileSync(out, md);
console.log("\n" + md);
console.log(`Saved to ${out.pathname}`);
