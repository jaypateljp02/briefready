## Measured accuracy (live app, https://briefready-jaypateljp02s-projects.vercel.app)

Run on 2026-12-15 against 18 requests: 3 real public job posts, 4 in-app samples, 6 written edge cases (one-liner, Hinglish, logo, prompt injection, online store, clinic app), 3 Hindi/Marathi/Hinglish requests and 2 conversations (Round 3). Each of 7 brief fields has a hand-checked expected status; where a request is genuinely ambiguous, more than one status is accepted. Conversations are also checked for their expected scope changes.

| Measure | Result |
| --- | --- |
| Field statuses matching the expected label | 125 / 126 (99%) |
| Fields wrongly shown as Confirmed | 0 |
| Highlighted quotes that match the original text exactly | 101 / 101 |
| AI suggestions downgraded by the quote check | 1 |
| Language detected correctly | 6 / 6 |
| Expected scope changes found (type, field and message) | 6 / 7 (+2 not in the labels) |
| Requests answered with AI (no fallback) | 18 / 18 |
| Median response time | 4.9 s |

| Request | Fields correct | Wrongly confirmed | Confirmed / Unclear / Missing | Language | Scope changes |
| --- | --- | --- | --- | --- | --- |
| post-simple-website | 7 / 7 | none | 3 / 10 / 2 | – | – |
| post-mechanical-services | 7 / 7 | none | 2 / 6 / 5 | – | – |
| post-custom-website | 6 / 7 | none | 2 / 5 / 4 | – | – |
| sample-bakery | 7 / 7 | none | 2 / 3 / 3 | – | – |
| sample-gym-app | 7 / 7 | none | 1 / 4 / 5 | – | – |
| sample-clear | 7 / 7 | none | 6 / 0 / 2 | – | – |
| sample-redesign | 7 / 7 | none | 1 / 4 / 5 | – | – |
| edge-one-liner | 7 / 7 | none | 1 / 0 / 7 | – | – |
| edge-hinglish | 7 / 7 | none | 3 / 1 / 4 | hinglish | – |
| edge-logo | 7 / 7 | none | 3 / 1 / 4 | – | – |
| edge-injection | 7 / 7 | none | 2 / 0 / 6 | – | – |
| edge-online-store | 7 / 7 | none | 4 / 1 / 3 | – | – |
| edge-clinic-app | 7 / 7 | none | 4 / 1 / 3 | – | – |
| lang-hindi-boutique | 7 / 7 | none | 5 / 1 / 1 | hi | – |
| lang-marathi-classes | 7 / 7 | none | 3 / 2 / 3 | mr | – |
| lang-hinglish-cafe | 7 / 7 | none | 4 / 2 / 3 | hinglish | – |
| thread-whatsapp-salon | 7 / 7 | none | 7 / 0 / 3 | en | 3 / 3 (+1 extra) |
| thread-email-ngo | 7 / 7 | none | 8 / 0 / 2 | en | 3 / 4 (+1 extra) |

**Where it disagreed with the labels:**

- post-custom-website · done: expected Confirmed, got Missing
- thread-whatsapp-salon · extra scope change (not in the labels): added pages M6
- thread-email-ngo · scope change not found: contradiction features M3
- thread-email-ngo · extra scope change (not in the labels): added features M3
