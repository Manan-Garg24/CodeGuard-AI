# Deployment Guide (Free-Tier Friendly)

## Recommended Service Architecture

| Component | Free-Tier Option | Key Notes & Limitations |
|---|---|---|
| React Frontend | **Vercel** or **Netlify** | Always-on static CDN; never put secrets in `VITE_*` variables. Set `VITE_API_URL` to your production Express `/api` URL. |
| PostgreSQL | **Neon** or **Supabase** | Free hosted PostgreSQL with connection string (`DATABASE_URL`). Enable SSL in `backend/config/db.js` (`NODE_ENV=production`). |
| Node.js Backend | **Render** (Web Service) | Free instances sleep after ~15 minutes of inactivity (30–60s cold start on wake). Run `npm run migrate` during release/start. |
| Python AI Service | **Render** (Web Service) | Deploy as a separate private/internal or API-key-protected web service (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`). |
| Redis (Optional) | **Upstash Redis** | Free serverless Redis (`REDIS_URL`). Leave `REDIS_URL` unset if running single-instance with the PostgreSQL-backed queue. |

## Production Environment Checklist

1. **Backend (`backend/.env` / Render Env)**:
   - `NODE_ENV=production`
   - `DATABASE_URL=<neon_or_supabase_postgres_url>`
   - `JWT_SECRET=<at_least_32_random_chars>`
   - `TOKEN_ENCRYPTION_KEY=<64_hex_chars>`
   - `FRONTEND_URL=https://your-app.vercel.app`
   - `AI_SERVICE_URL=https://your-ai-service.onrender.com`
   - `AI_SERVICE_API_KEY=<matching_shared_secret>`
   - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URI`
   - `GITHUB_WEBHOOK_SECRET`
2. **AI Service (`ai-service/.env` / Render Env)**:
   - `AI_SERVICE_API_KEY=<matching_shared_secret>`
   - `GEMINI_API_KEY=<your_gemini_api_key>`
3. **Frontend (`Vercel Env`)**:
   - `VITE_API_URL=https://your-backend.onrender.com/api`
   - `frontend/vercel.json` is already included for React Router SPA refresh routing.
