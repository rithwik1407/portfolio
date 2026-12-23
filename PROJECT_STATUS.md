# Project status

Updated 23 December 2026.

## Milestones
- [x] 1. Content model, architecture and design system
- [x] 2. Site: 8 page types, résumé, themes, mobile navigation, contact form
- [x] 3. 3D hero with fallbacks, and 3D tilt on project cards
- [x] 4. Project pages and architecture explorer
- [x] 5. Multi-agent assistant, interview simulator and AI Studio
- [x] 6. Audit, automated tests, CI and deployment files
- [x] 7. Portfolio limited to SquadSync, Kubernetes IDS, Morning Pulse AI and NeuroFS
- [x] 8. Résumé facts: education, certifications, volunteering, achievements and the PDF download
- [x] 9. First deployment: https://bitfolio-kappa.vercel.app
- [x] 10. Faster assistant whose answers survive leaving the page
- [x] 11. New hero from reference image 1: 3D portrait panel, rings, platform, live landscape, new menu bar
- [x] 11b. Chosen by the owner on 23 December 2026: crystal arrow cursor with all six extras, 3D skills globe, command bar (Ctrl K), warp between pages
- [ ] 12. AI Digital Twin and Architecture Lab from reference images 2 and 3, and remaining live checks

## Facts still needed (`npm run content:check`)
- Personal contribution to Kubernetes IDS
- Dates and certificates for the achievements

## Decisions
- Sharpness (23 December 2026): the 3D scene and landscape use the full screen density, up to 3x. Portraits and screenshots are served at quality 90. The portrait is limited by the owner's photo, about 800 pixels wide after the crop.
- Speed (23 December 2026): clear questions use one Gemini call on the low-latency model, with a 9 second limit. Checked answers are kept in `answer_cache`, and the four suggested questions are prepared at start-up.
- An answer continues on the server when the visitor leaves (`app/agents/jobs.py`). The browser asks again with the same `requestId` and replays it.
- `content/` feeds both the site and the assistant, so they can't disagree.
- Rules route clear questions. Gemini is asked only when the rules are unsure.
- Answers are fact-checked before any text is sent, so steps stream live and the text follows.
- Kubernetes IDS results come from `models/k8s-lab-live`. The "known limitation" in that repository's README predates the retrained model.
- The Morning Pulse thumbnail is a supplied illustration (its "94.8" is not a real figure) and is labelled as one.
- The supplied agent network picture is used for AI Studio, because it shows this assistant's agents.
- MindBridge, Sentinel and VisiMed content sits in `content/archive`, unpublished.

- The published résumé PDF is the owner's file with the phone number removed, because the repository and site are public.
- Named Bitfolio since 22 December 2026 (previously DevVerse). The GitHub repository is still called `portfolio`.
- The placement at Bristol Myers Squibb is shown as a placement, not as a job that has started. "Open to opportunities" was removed.

## Waiting for the owner
- Reference images 2 and 3 (AI Digital Twin and Architecture Lab). The hero from image 1 is built.
- The reference says CGPA 8.99, the résumé says 9.00. The site shows 9.00.

## Known limits
- Rate limits and the daily token count are in memory: one API instance only.
- The contact form opens the visitor's email app. It doesn't send by itself.
- A deprecation notice (`THREE.Clock`) comes from React Three Fiber and is harmless.
