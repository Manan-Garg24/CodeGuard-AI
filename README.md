# CodeGuard AI

An AI-powered GitHub pull request review and code quality platform built with **React + Vite + Tailwind CSS + Recharts**, **Node.js + Express + PostgreSQL**, and **Python FastAPI + Semgrep + Gitleaks + Gemini AI**.

## Architecture

```text
React + Vite Frontend (:5173)
        │  JWT Auth + /api proxy
        ▼
Node.js + Express Backend (:5000)
        ├──► PostgreSQL (Users, Encrypted GitHub Tokens, Repos, PRs, Jobs, Reviews, Findings, History)
        ├──► Job Queue (BullMQ + Redis when REDIS_URL set, or PostgreSQL-backed durable queue)
        └──► Python FastAPI AI Service (:8000, X-API-Key protected)
                ├──► Semgrep (Deterministic Static Analysis, CWE/OWASP)
                ├──► Gitleaks (Secret Detection & Value Masking)
                └──► Gemini API (Redacted-Diff Review + Pydantic JSON Validation)
```

## Key Security & Engineering Features

- **Authentication & Input Validation**: `bcrypt` password hashing (12 rounds), signed JWTs, Zod request schemas, security headers, and rate limiting.
- **GitHub Security**: AES-256-GCM encrypted GitHub tokens at rest, OAuth CSRF `state` JWT verification, and `HMAC-SHA256` constant-time webhook signature verification (`POST /api/github/webhook`).
- **Safe Analysis Pipeline**: PR diffs are scanned inside isolated temporary directories without executing untrusted repo code; secrets are masked in reports and redacted before AI prompts.
- **Transparent Scoring & Reports**: Deterministic `0–100` Security & Quality scores, Recharts trend & severity visualizations, and downloadable `.md` review reports.

## Local Setup & Commands

1. **Database Migrations (`backend/`)**:
   ```powershell
   cd backend
   npm install
   npm run migrate
   ```
2. **Backend API (`backend/`)**:
   ```powershell
   npm run dev
   ```
3. **Python AI Service (`ai-service/`)**:
   ```powershell
   cd ai-service
   .\.venv\Scripts\uvicorn.exe app.main:app --port 8000
   ```
4. **Frontend (`frontend/`)**:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

## Automated Tests

- **Backend (`backend/`)**: `npm test` (`node --test tests/*.test.js`)
- **AI Service (`ai-service/`)**: `.\.venv\Scripts\python.exe -m unittest discover -s tests -v`

## Further Docs

- [Deployment Guide](docs/DEPLOYMENT.md)
- [Placement Interview Guide](docs/INTERVIEW_GUIDE.md)
