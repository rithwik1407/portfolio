# Project status

Updated 22 December 2026.

## Milestones
- [x] 1. Content model, architecture and design system
- [x] 2. Site: 8 page types, résumé, themes, mobile navigation, contact form
- [x] 3. 3D hero with fallbacks, and 3D tilt on project cards
- [x] 4. Project pages and architecture explorer
- [x] 5. Multi-agent assistant, interview simulator and AI Studio
- [x] 6. Audit, automated tests, CI and deployment files
- [x] 7. Portfolio limited to SquadSync, Kubernetes IDS, Morning Pulse AI and NeuroFS
- [ ] 8. First deployment and the live checks in docs/TEST_REPORT.md

## Facts still needed (`npm run content:check`)
- Education: degree, institution, years
- Résumé PDF. Until then the résumé buttons open a printable page built from the content.
- Experience: jobs or internships
- Personal contribution to Kubernetes IDS and Morning Pulse AI
- Dates, descriptions and certificates for the achievements

## Decisions
- `content/` feeds both the site and the assistant, so they can't disagree.
- Rules route clear questions. Gemini is asked only when the rules are unsure.
- Answers are fact-checked before any text is sent, so steps stream live and the text follows.
- Kubernetes IDS results come from `models/k8s-lab-live`. The "known limitation" in that repository's README predates the retrained model.
- The Morning Pulse thumbnail is a supplied illustration (its "94.8" is not a real figure) and is labelled as one.
- The supplied agent network picture is used for AI Studio, because it shows this assistant's agents.
- MindBridge, Sentinel and VisiMed content sits in `content/archive`, unpublished.

## Known limits
- Rate limits and the daily token count are in memory: one API instance only.
- The contact form opens the visitor's email app. It doesn't send by itself.
- A deprecation notice (`THREE.Clock`) comes from React Three Fiber and is harmless.
