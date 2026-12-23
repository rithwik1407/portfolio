# Deployment

Order: Gemini key, database, API, site, then connect the two. Everything here has a free plan.

## 1. Gemini key

1. Open https://aistudio.google.com/apikey and sign in with your Google account.
2. Accept the terms. A new user gets a project and a key automatically. Otherwise click **Create API key**.
3. Copy the key. Treat it like a password: never put it in GitHub, the frontend or a chat.
4. Try it locally first. Put `GEMINI_API_KEY=your_key` in `backend/.env`, restart the API and open
   http://localhost:8000/ready. It should say `"assistant":"model"`. Ask a question, then open "How this answer was made".
   "Written by a language model" means the key works. "Quoted directly" means the call failed: check the API window.

## 2. Database on Neon

1. Sign in at https://console.neon.tech and click **New Project**. Name it `bitfolio` and pick a Singapore region.
2. Click **Connect** and copy the connection string (`postgresql://...`). Pooled or direct both work.

The API creates the pgvector extension and all tables on its first start. Render's own free database expires after 30 days.

## 3. API on Render

**Use a different workspace from SquadSync.** Render gives each workspace 750 free hours a month and suspends every free
web service in it when they run out. SquadSync is kept awake all month and uses nearly all of them.

1. Choose **New**, then **Blueprint**, and pick the `portfolio` repository. `render.yaml` does the setup.
2. Fill in the values it asks for:

| Variable | Value |
|---|---|
| `DATABASE_URL` | the Neon connection string |
| `GEMINI_API_KEY` | your key |
| `CORS_ORIGINS` | `http://localhost:3000` for now. You change it in step 5 |

3. When it is live, copy its address and open `<address>/ready`. Expect `"database":"ok"` and `"assistant":"model"`.

## 4. Site on Vercel

1. Choose **Add New**, then **Project**, and import the `portfolio` repository.
2. Set the project name to `bitfolio`. The name decides the address, if it is still free.
3. Next to **Root Directory** click **Edit** and choose `frontend`. Keep "Include source files outside of the Root
   Directory" on, because the shared `content` folder is outside it.
4. Add these variables, then click **Deploy**:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | the Render address, with no slash at the end |
| `NEXT_PUBLIC_SITE_URL` | the site's address, for example `https://bitfolio.vercel.app` |
| `NEXT_PUBLIC_SHOW_PLACEHOLDERS` | `false`, to hide the "To be added" notes |

If Vercel gives you a different address, correct `NEXT_PUBLIC_SITE_URL` and redeploy. These values are fixed at build time.

## 5. Connect the two

In Render open the service, then **Environment**. Set `CORS_ORIGINS` to the exact Vercel address, with `https://` and no
slash at the end. Save and let it redeploy. Until this is done the site opens but the assistant can't be reached.

## 6. Check the live site

- Ask the assistant a question. The first one after 15 quiet minutes can take about a minute, because the API was asleep.
- Open the site on a phone.
- In Render's logs, find an `assistant answered` line and check `mode`, `latency_ms` and `tokens`.

After this, every push to `main` deploys both parts again.

## 7. Keep it awake (recommended)

Opening the site already wakes the API. To avoid the wait entirely, let a free monitor such as UptimeRobot open
`<your Render address>/health` every 5 minutes. One service running all month uses at most 744 of the 750 free hours,
so do this only if it is the only free web service in its workspace.

## Operations

| Topic | Detail |
|---|---|
| Health | `/health` answers if the process is up, and Render polls it. `/ready` also checks the database and returns 503 if it fails. |
| Logs | One JSON line per request, with a request id that is also in the `X-Request-ID` response header. Questions are not logged. |
| Migrations | Run automatically on start. New one: `alembic revision --autogenerate -m "..."` |
| Stored data | Conversations, interviews and traces are deleted after `SESSION_RETENTION_DAYS`, when the API starts. |
| Scaling | Rate limits and the daily token count are kept in memory. Move them to Redis before running more than one instance. |
| Other hosts | `CLIENT_IP_HEADER` is right for Render only. Elsewhere set `TRUSTED_PROXY_COUNT`. |
