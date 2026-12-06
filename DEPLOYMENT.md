# Deployment Guide

BB Pulse has two parts that deploy separately:

| Part | Folder | Host | Config file |
|------|--------|------|-------------|
| Frontend (React + Vite) | `fe/` | **Vercel** | `fe/vercel.json` |
| Backend (FastAPI) | `be/` | **Render** | `render.yaml` (repo root) |

```
Browser ──► Vercel (static React app)
              │  VITE_API_BASE
              ▼
           Render (FastAPI)  ──►  Azure OpenAI (lead + subagent models)
              │
              └── Persistent disk /var/data  (runs, knowledge bases, evals)
```

**Deploy the backend first.** The frontend needs the backend URL at build time.

---

## 1. Backend on Render

### 1.1 What you need
- A Render account connected to the GitHub repo.
- Azure OpenAI endpoint and API key.
- A **paid plan (Starter or above)** if you want data to survive restarts. Render's free plan has no persistent disk. Without one, all runs, knowledge bases and evals are lost on every deploy or restart.

### 1.2 Deploy with the Blueprint (recommended)
1. Push the repo to GitHub. `render.yaml` must be on the branch you deploy.
2. In Render, go to **New → Blueprint** and select the repo.
3. Render reads `render.yaml` and creates the service **bb-pulse-api** with:
   - root directory `be/`
   - build: `pip install -r requirements.txt`
   - start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - health check: `/api/health`
   - a 1 GB disk mounted at `/var/data`
4. Render asks for the secret values. Fill in:

| Variable | Example | Notes |
|----------|---------|-------|
| `AZURE_OPENAI_ENDPOINT` | `https://<resource>.services.ai.azure.com/` | Secret |
| `AZURE_OPENAI_API_KEY` | `••••••` | Secret. Never commit it. |
| `CORS_ORIGINS` | `https://bb-pulse.vercel.app` | Your Vercel production URL. Fill it in after step 2. You can use a temporary value now. |

5. Click **Apply**. Wait for the deploy to finish.
6. Check it works:
   ```bash
   curl https://bb-pulse-api.onrender.com/api/health
   # {"ok":true}
   ```

### 1.3 Variables already set by `render.yaml`

| Variable | Value | Purpose |
|----------|-------|---------|
| `PYTHON_VERSION` | `3.12.7` | Python runtime |
| `DATA_DIR` | `/var/data` | Stores data on the persistent disk |
| `LEAD_MODEL` | `gpt-5.5` | Lead (orchestrator) agent |
| `WORKER_MODEL` | `gpt-5.2` | Subagents |
| `CITATION_MODEL` / `SEARCH_MODEL` | `gpt-5.2` | Citation agent and web search |
| `SEARCH_PROVIDER` | `azure` | `azure` or `ddgs` (keyless fallback) |
| `CORS_ORIGIN_REGEX` | `https://bb-pulse(-[a-z0-9-]+)?\.vercel\.app` | Allows this project's Vercel production and preview URLs |

The model values must match the **deployment names** in your Azure resource. Change them in Render (**Environment** tab) if your deployments are named differently.

### 1.4 Manual setup (without the Blueprint)
**New → Web Service** → pick the repo, then:
- **Root Directory:** `be`
- **Runtime:** Python 3
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/api/health`
- **Disks:** add one, mount path `/var/data`
- **Environment:** add every variable from tables 1.2 and 1.3

---

## 2. Frontend on Vercel

### 2.1 Deploy from the Vercel dashboard
1. Go to **Add New → Project** and import the GitHub repo.
2. Set **Root Directory** to `fe`. Vercel then picks up `fe/vercel.json`:
   - framework: Vite
   - install: `npm ci`
   - build: `npm run build`
   - output: `dist`
3. Name the project **bb-pulse**. The CORS regex on the backend expects this name. If you choose another name, update `CORS_ORIGIN_REGEX` on Render.
4. Under **Environment Variables**, add:

| Variable | Value | Environments |
|----------|-------|--------------|
| `VITE_API_BASE` | `https://bb-pulse-api.onrender.com` | Production, Preview |

   Do not add a trailing slash. Do not add `/api`. The app adds it.

5. Click **Deploy**.

### 2.2 Or deploy with the Vercel CLI
```bash
npm i -g vercel
vercel login
cd fe
vercel link                                   # create or link project "bb-pulse"
vercel env add VITE_API_BASE production       # paste the Render URL
vercel env add VITE_API_BASE preview
vercel --prod
```

> `VITE_*` variables are built into the JavaScript at build time. After you change `VITE_API_BASE`, **redeploy** the frontend for it to take effect.

---

## 3. Connect the two
1. Copy the Vercel production URL, e.g. `https://bb-pulse.vercel.app`.
2. In Render → **bb-pulse-api → Environment**, set `CORS_ORIGINS` to that URL. Separate several URLs with commas. Save. Render redeploys.
3. Open the Vercel URL, start a research run, and check that:
   - subagent cards update live (this uses the SSE stream at `/api/runs/{id}/stream`)
   - the **Report** tab loads
   - **Evals** and **Knowledge base** pages open without errors

---

## 4. Automatic redeploys
- **Render:** `autoDeploy: true` redeploys the backend on each push to the connected branch.
- **Vercel:** each push to the production branch deploys to production. Other branches and PRs get preview URLs, which the backend CORS regex already allows.

---

## 5. Troubleshooting

| Problem | Cause | Fix |
|---------|-------|-----|
| Browser shows a CORS error | The Vercel URL is not in `CORS_ORIGINS` and does not match `CORS_ORIGIN_REGEX` | Add the exact URL to `CORS_ORIGINS` on Render |
| Frontend calls `/api/...` on the Vercel domain and gets 404 | `VITE_API_BASE` was missing at build time | Set it in Vercel and redeploy |
| `405 Method Not Allowed` | The request reached an old backend without that route | Redeploy the backend and confirm the latest commit is live |
| Runs or KBs disappear after a deploy | No persistent disk (free plan) | Use a paid plan with the disk at `/var/data` and `DATA_DIR=/var/data` |
| First request takes ~1 minute | Free Render instances sleep when idle | Use a paid instance, or expect a cold start |
| Run stops with an Azure error | Wrong endpoint, key or deployment name | Check the Render env vars against your Azure deployments |
| Live updates stop mid-run | A proxy closed the long-lived SSE connection | The app reconnects and resumes from the last event; refresh if it stays stuck |

---

## 6. Security checklist
- [ ] `.env` files are **not** committed (they are in `.gitignore`).
- [ ] Azure keys exist only in Render's environment settings.
- [ ] `CORS_ORIGINS` lists only your own frontend URLs.
- [ ] The API has **no login** yet. Anyone with the Render URL can start runs, which use your Azure quota. Add authentication or rate limits before sharing it widely.
