## Measured accuracy (rules-only baseline (no AI))

Run on 2026-12-15 against 18 requests: 3 real public job posts, 4 in-app samples, 6 written edge cases (one-liner, Hinglish, logo, prompt injection, online store, clinic app), 3 Hindi/Marathi/Hinglish requests and 2 conversations (Round 3). Each of 7 brief fields has a hand-checked expected status; where a request is genuinely ambiguous, more than one status is accepted. Conversations are also checked for their expected scope changes.

| Measure | Result |
| --- | --- |
| Field statuses matching the expected label | 67 / 126 (53%) |
| Fields wrongly shown as Confirmed | 0 |
| Highlighted quotes that match the original text exactly | 40 / 40 |
| AI suggestions downgraded by the quote check | 0 |
| Language detected correctly | 6 / 6 |
| Expected scope changes found (type, field and message) | 0 / 8 |

| Request | Fields correct | Wrongly confirmed | Confirmed / Unclear / Missing | Language | Scope changes |
| --- | --- | --- | --- | --- | --- |
| post-simple-website | 4 / 7 | none | 0 / 9 / 5 | – | – |
| post-mechanical-services | 5 / 7 | none | 0 / 7 / 7 | – | – |
| post-custom-website | 4 / 7 | none | 0 / 5 / 6 | – | – |
| sample-bakery | 5 / 7 | none | 0 / 3 / 5 | – | – |
| sample-gym-app | 6 / 7 | none | 0 / 5 / 5 | – | – |
| sample-clear | 1 / 7 | none | 0 / 0 / 7 | – | – |
| sample-redesign | 6 / 7 | none | 0 / 4 / 7 | – | – |
| edge-one-liner | 6 / 7 | none | 0 / 0 / 7 | – | – |
| edge-hinglish | 4 / 7 | none | 0 / 1 / 6 | hinglish | – |
| edge-logo | 4 / 7 | none | 0 / 2 / 7 | – | – |
| edge-injection | 6 / 7 | none | 0 / 0 / 7 | – | – |
| edge-online-store | 2 / 7 | none | 0 / 0 / 7 | – | – |
| edge-clinic-app | 2 / 7 | none | 0 / 0 / 7 | – | – |
| lang-hindi-boutique | 2 / 7 | none | 0 / 1 / 6 | hi | – |
| lang-marathi-classes | 4 / 7 | none | 0 / 2 / 7 | mr | – |
| lang-hinglish-cafe | 3 / 7 | none | 0 / 1 / 7 | hinglish | – |
| thread-whatsapp-salon | 2 / 7 | none | 0 / 0 / 7 | en | 0 / 4 |
| thread-email-ngo | 1 / 7 | none | 0 / 0 / 7 | en | 0 / 4 |

**Where it disagreed with the labels:**

- post-simple-website · deliverable: expected Confirmed, got Missing
- post-simple-website · pages: expected Unclear or Confirmed, got Missing
- post-simple-website · content: expected Confirmed, got Missing
- post-mechanical-services · deliverable: expected Confirmed, got Missing
- post-mechanical-services · features: expected Confirmed, got Missing
- post-custom-website · deliverable: expected Confirmed, got Missing
- post-custom-website · content: expected Confirmed, got Missing
- post-custom-website · done: expected Confirmed, got Missing
- sample-bakery · deliverable: expected Confirmed, got Missing
- sample-bakery · features: expected Confirmed, got Missing
- sample-gym-app · deliverable: expected Confirmed, got Missing
- sample-clear · deliverable: expected Confirmed, got Missing
- sample-clear · pages: expected Confirmed, got Missing
- sample-clear · content: expected Confirmed, got Missing
- sample-clear · deadline: expected Confirmed, got Missing
- sample-clear · budget: expected Confirmed, got Missing
- sample-clear · done: expected Confirmed, got Missing
- sample-redesign · deliverable: expected Confirmed or Unclear, got Missing
- edge-one-liner · deliverable: expected Unclear or Confirmed, got Missing
- edge-hinglish · deliverable: expected Confirmed, got Missing
- edge-hinglish · features: expected Confirmed, got Missing
- edge-hinglish · budget: expected Confirmed, got Missing
- edge-logo · deliverable: expected Confirmed, got Missing
- edge-logo · deadline: expected Confirmed or Unclear, got Missing
- edge-logo · budget: expected Confirmed, got Missing
- edge-injection · deliverable: expected Confirmed, got Missing
- edge-online-store · deliverable: expected Confirmed, got Missing
- edge-online-store · pages: expected Confirmed or Unclear, got Missing
- edge-online-store · features: expected Confirmed, got Missing
- edge-online-store · content: expected Confirmed or Unclear, got Missing
- edge-online-store · deadline: expected Unclear or Confirmed, got Missing
- edge-clinic-app · deliverable: expected Confirmed, got Missing
- edge-clinic-app · features: expected Confirmed, got Missing
- edge-clinic-app · deadline: expected Confirmed or Unclear, got Missing
- edge-clinic-app · budget: expected Confirmed or Unclear, got Missing
- edge-clinic-app · done: expected Confirmed, got Missing
- lang-hindi-boutique · deliverable: expected Confirmed, got Missing
- lang-hindi-boutique · pages: expected Confirmed, got Missing
- lang-hindi-boutique · features: expected Confirmed, got Missing
- lang-hindi-boutique · content: expected Confirmed or Unclear, got Missing
- lang-hindi-boutique · budget: expected Confirmed, got Missing
- lang-marathi-classes · deliverable: expected Confirmed, got Missing
- lang-marathi-classes · features: expected Confirmed, got Missing
- lang-marathi-classes · deadline: expected Confirmed, got Missing
- lang-hinglish-cafe · deliverable: expected Confirmed, got Missing
- lang-hinglish-cafe · features: expected Confirmed, got Missing
- lang-hinglish-cafe · content: expected Confirmed, got Missing
- lang-hinglish-cafe · deadline: expected Confirmed, got Missing
- thread-whatsapp-salon · deliverable: expected Confirmed, got Missing
- thread-whatsapp-salon · pages: expected Confirmed, got Missing
- thread-whatsapp-salon · features: expected Confirmed, got Missing
- thread-whatsapp-salon · deadline: expected Confirmed, got Missing
- thread-whatsapp-salon · budget: expected Confirmed, got Missing
- thread-whatsapp-salon · scope change not found: added deadline M4
- thread-whatsapp-salon · scope change not found: added features M5
- thread-whatsapp-salon · scope change not found: changed budget M6
- thread-whatsapp-salon · scope change not found: removed pages M6
- thread-email-ngo · deliverable: expected Confirmed, got Missing
- thread-email-ngo · pages: expected Confirmed, got Missing
- thread-email-ngo · features: expected Confirmed, got Missing
- thread-email-ngo · content: expected Confirmed, got Missing
- thread-email-ngo · deadline: expected Confirmed, got Missing
- thread-email-ngo · budget: expected Confirmed, got Missing
- thread-email-ngo · scope change not found: added deadline M2
- thread-email-ngo · scope change not found: added features M2
- thread-email-ngo · scope change not found: changed budget M3
- thread-email-ngo · scope change not found: removed features M3
