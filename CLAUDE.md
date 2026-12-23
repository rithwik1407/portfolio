# Bitfolio

Portfolio of Akula Rithwik with an interactive 3D hero and a multi-agent assistant that answers from verified data.
Read `PROJECT_STATUS.md` before starting, and update it after every milestone.

## Rules
- `content/` is the only source of facts. The site and the assistant both read it. `null` means "not supplied yet".
- Never invent projects, links, employers, dates, metrics or test results. Leave the field `null` instead.
- Only projects in `content/projects` are published. `content/archive` is kept but never loaded.
- Contribution and status text must come from the owner or the project's repository.
- Keys live in `backend/.env` only. Anything named `NEXT_PUBLIC_` is visible to every visitor.
- Review existing modules before changing them, run the tests, and report real results.

## Layout
- `content/` data, validated by `backend/app/portfolio/schema.py` and `frontend/src/lib/schema.ts` (keep both in step)
- `frontend/` Next.js 16 App Router. Read `frontend/AGENTS.md`: this version differs from older ones.
- `backend/` FastAPI and LangGraph. `app/agents/graph.py` is the workflow, `verifier.py` the fact check.

## Design
- Background #08090D, surface #11131B, elevated #191C28, violet #8B5CF6, blue #38BDF8, cyan #22D3EE, text #F8FAFC, muted #9299AA.
- Buttons use #7C4DEF, because white on #8B5CF6 misses the 4.5:1 contrast minimum.
- Space Grotesk for headings, Inter for text, JetBrains Mono for technical labels.
- Motion is subtle and always respects `prefers-reduced-motion`. Text is never hidden until JavaScript runs.
- The 3D scene loads after the page is idle and only on capable devices. `hero-portrait.webp`, a still of that scene, covers everyone else. Render it again at 3x when the scene changes.
- Everything is drawn at the screen's own resolution (`sceneDpr` in `capability.ts`). When a device is slow, drop particles first, never resolution below 2x.
- The hero follows the owner's reference image and stays dark in both themes. Its figures are counted from `content/`.
- The portrait is the owner's leaf-print shirt photo with a new background (his choice over the blazer photo). Never alter the face. Tech chips use neutral icons, not brand logos.

- The crystal cursor (`components/fx/`) is the browser's own cursor with pictures of 3D poses, so it is as fast as a normal one. Never replace it with an arrow drawn by the page: that lags. Only its light is drawn on a canvas, which stops when idle.
- The cursor, the warp between pages and the globe's spin are off with reduced motion. The command bar can switch the cursor off.

## Checks
- Frontend: `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e`
- Backend: `ruff check app tests && python -m pytest`. Set `TEST_POSTGRES_URL` to include the pgvector tests.
