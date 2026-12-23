# Bitfolio

A developer portfolio with an interactive 3D hero, explorable project architectures and an AI assistant that answers
from verified portfolio data, shows its sources and says so when a fact is missing.

| Part | Built with |
|---|---|
| Site | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Motion, React Three Fiber, React Flow |
| Assistant API | FastAPI, LangGraph, Gemini, SQLAlchemy, PostgreSQL with pgvector (SQLite locally) |
| Content | JSON files in `content/`, shared by both |

## Run it (no Docker)

You need Node.js 22 and Python 3.12. The site works on its own; start the API too if you want the assistant.

```powershell
git clone https://github.com/rithwik1407/portfolio.git
cd portfolio
```

**API** (Windows PowerShell)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1          # macOS or Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env                 # add GEMINI_API_KEY when you have one
python -m uvicorn app.main:app --reload --port 8000
```

**Site** (second terminal)
```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev                            # http://localhost:3000
```

Without a Gemini key the assistant still routes, retrieves and cites, but quotes the portfolio text instead of writing its own.

## Update the content

Edit the files in `content/`. Both apps validate them and refuse to start or build with a broken file.

| To do | Where |
|---|---|
| See what is still missing | `cd frontend`, then `npm run content:check` |
| Add education, contact or résumé | `content/profile.json`. Put the PDF in `frontend/public/` and set `"resumePdf": "/resume.pdf"` |
| Add a job or internship | `content/experience.json` (example below) |
| Add your role in a project | `contribution` in `content/projects/<project>.json` |
| Add a project | New file in `content/projects/`, plus one import line in `frontend/src/lib/content.ts` |
| Hide the "To be added" notes | `NEXT_PUBLIC_SHOW_PLACEHOLDERS=false` |

```json
{ "experiences": [ { "id": "company-2026", "role": "Role", "organization": "Company", "kind": "internship",
  "start": "2026-05", "end": "2026-07", "summary": "What you did.", "highlights": [] } ] }
```

## How the assistant works

```
question → Supervisor → specialists in parallel → coordinator → answer → fact check → visitor
             (rules first, Gemini      ↑ hand-off ↓                        │
              only when unsure)        another agent             one rewrite, then quoted text
```

- **Agents:** Supervisor, Profile, Project Expert, Skills, Achievement, Resume and Technical Interview. Only the ones needed run.
- **Tools:** each agent has its own allow-list of typed tools. Tools return verified passages, never free text.
- **Retrieval:** keyword search always works. With PostgreSQL and a key, pgvector results are merged in.
- **Fact check:** links, numbers, names, technologies and career claims must appear in the retrieved passages. An answer that fails twice is replaced with the passages.
- **Limits:** agents, tool calls, model calls, tokens and time are capped per request, tokens are capped per day, and visitors are rate-limited.
- **Speed:** clear questions need one model call. Checked answers to standalone questions are stored and reused until the content changes.
- **Interruptions:** an answer continues on the server when the visitor leaves, and is replayed when they return.
- **Trace:** every answer lists its steps, and `agent_runs` stores them with latency and token use.

More: [deployment guide](docs/DEPLOYMENT.md), [test report](docs/TEST_REPORT.md), [project status](PROJECT_STATUS.md).
