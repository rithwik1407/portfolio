# Test report, 22 December 2026

Run on Linux (2 CPU cores, no GPU) with Node.js 22, Python 3.12, PostgreSQL 16 with pgvector, and Chrome.
Production build of the site, against the real API.

## Results

| Check | Result |
|---|---|
| Backend tests, including pgvector on a real PostgreSQL | 107 (104 run locally on 23 December 2026, the 3 pgvector tests run in CI) |
| Frontend unit tests | 23 passed |
| Browser tests, desktop and phone size | 104 passed, 2 skipped (the mobile menu test on desktop, the cursor test on phones) |
| Type check, ESLint, Ruff | No errors |
| `npm audit` for production packages | 0 vulnerabilities |
| axe-core WCAG 2.2 AA, every page, dark and light, both sizes | 0 violations |
| Content security policy violations | 0 |

## Audit

| Area | What was checked | Result |
|---|---|---|
| Frontend performance | Lighthouse on home, a project page and AI Studio | 99 to 100 on mobile, 100 on desktop. Largest paint 0.8 to 0.9 s on simulated mobile, layout shift 0. **Without the 3D scene**: see below |
| Accessibility and SEO | Lighthouse, axe, link crawl, titles, canonical links, sitemap, preview image | 100 and 100, no broken internal links |
| Responsive | No sideways scroll on any page at both sizes | Pass |
| 3D scene | Loads after idle, stops drawing off screen, never downloaded with reduced motion, falls back to the still image | Pass. 248 KB compressed, in its own file |
| API validation | Empty, oversized and unknown input, wrong ids | Rejected with a reason |
| Database | Migration on SQLite and PostgreSQL, sync, re-embedding only of changed text | Pass |
| Agent routing | 20 single questions, combined questions, follow-ups, project aliases | Pass, one agent for simple questions |
| Retrieval | 24 questions with known answers, keyword search | recall@4 1.00, MRR 1.00. The set is small and written by hand alongside the content, so expect lower on real questions |
| Unsupported answers | 12 invented claims (employer, link, metric, degree and more) | All caught. A repeated invention is replaced before the visitor sees any of it |
| Failures | Model outage, wrong key, one agent failing, timeout, storage down, vector search down | Every case still answered from verified text |
| Rate limits | Per visitor, forged address headers | Pass |
| Secrets | No key in the repository or the browser bundle. The key is hidden in logs | Pass |
| Latency without a model | 100 requests | 14 ms median one at a time, 253 ms at 20 at once |

## Not verified

| Item | Why | How to check |
|---|---|---|
| Real Gemini answers, their quality, latency and cost | No key here, and this network blocks Google's API. The adapter was tested with stand-in replies | Add the key, ask 10 questions, read "How this answer was made" |
| Quality of pgvector results with Gemini embeddings | Same reason. The database path was tested with simple test vectors. The 0.55 distance limit is an estimate | Compare answers with and without the key |
| 3D frame rate on real phones and laptops | No GPU here | Open the site on your phone. `?scene=on` and `?scene=off` force each version |
| Lighthouse with the 3D scene running | The scene stays off on a two-core machine like this one | Run Lighthouse on your laptop |
| Deployment on Vercel and Render, and the CI workflow | Not deployed or pushed yet | Follow DEPLOYMENT.md |
| Windows | Built and tested on Linux only | Follow the README |
| The SquadSync link | The page answers, but its features were not tested | Open it once before sharing |

**Verdict:** the code is ready to deploy. Call it production-ready after the live checks above.

## Live site, 23 December 2026 (server awake)
| Check | Result |
| --- | --- |
| Suggested question | 0.0 s on the server, stored answer |
| New question about SquadSync | 0.9 s on the server, one Gemini call, every claim matched (18.8 s before the change, for a different question) |
| Leave the page during an answer, then return | The answer was there |

Each time is a single measurement. The first question after Render has put the server to sleep still waits about a minute.
