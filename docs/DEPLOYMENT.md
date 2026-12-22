# Deployment

Order matters: database, then API, then site, then connect the two.

## 1. Database

Any PostgreSQL with pgvector works. Render's free database is deleted soon after 30 days, so use a provider whose free
plan doesn't expire, such as Neon. Create a project and copy its connection string (`postgresql://...`). The API creates
the extension and tables itself on first start.

## 2. API on Render

1. Push this repository to GitHub.
2. In Render choose **New**, then **Blueprint**, and pick the repository. `render.yaml` sets everything up.
3. Fill in the three values it asks for:

| Variable | Value |
|---|---|
| `DATABASE_URL` | the connection string from step 1 |
| `GEMINI_API_KEY` | from https://aistudio.google.com/apikey (can be added later) |
| `CORS_ORIGINS` | the site's address from step 3, no slash at the end |

4. Open `https://<your-api>.onrender.com/ready`. Expect `"database":"ok"` and `"assistant":"model"`
   (`"verified-text"` means the key is missing).

Free services sleep when idle, so the first question can take up to a minute. The site tells the visitor it is waking up.
Render gives a workspace 750 free hours a month. An always-awake SquadSync API uses nearly all of them, so put this API
in another workspace or on a paid plan if you want both.

## 3. Site on Vercel

1. **Add New**, then **Project**, and pick the repository.
2. Set **Root Directory** to `frontend`. Keep "Include source files outside of the Root Directory" on, because the content folder is outside it.
3. Add the variables, then deploy:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | the API address from step 2 |
| `NEXT_PUBLIC_SITE_URL` | the site's address |
| `NEXT_PUBLIC_SHOW_PLACEHOLDERS` | `false` to hide unfinished facts |

These values are fixed at build time, so redeploy after changing one.

## 4. Check the live site

- Ask the assistant a question, then open "How this answer was made".
- Open the site on a phone and turn on reduced motion once.
- Check the preview image with LinkedIn's Post Inspector.
- In Render's logs, find an `assistant answered` line and check `mode`, `latency_ms` and `tokens`.

## Operations

| Topic | Detail |
|---|---|
| Health | `/health` answers if the process is up. `/ready` also checks the database and returns 503 if it fails. |
| Logs | One JSON line per request, with a request id that is also in the `X-Request-ID` response header. Questions are not logged. |
| Migrations | Run automatically on start. New one: `alembic revision --autogenerate -m "..."` |
| Stored data | Conversations, interviews and traces are deleted after `SESSION_RETENTION_DAYS`, when the API starts. |
| Scaling | Rate limits and the daily token count are kept in memory. Move them to Redis before running more than one instance. |
| Other hosts | `CLIENT_IP_HEADER` is right for Render only. Elsewhere set `TRUSTED_PROXY_COUNT`. |
