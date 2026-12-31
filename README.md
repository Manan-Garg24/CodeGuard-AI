# CodeGuard AI

An AI-powered GitHub pull request review and code quality platform built step by step as a full-stack + AI engineering project.

## What CodeGuard AI Aims to Do

When a developer connects a GitHub repository and analyzes a pull request, CodeGuard AI will:

- Fetch pull request metadata, changed files, and diffs from GitHub
- Run deterministic static analysis (**Semgrep**), secret detection (**Gitleaks**), and dependency audits (**npm audit** / **pip-audit**)
- Send safe, non-secret code diffs to a **Python FastAPI + Gemini API** service for beginner-friendly explanations, suggested fixes, and recommended test cases
- Process long-running analysis tasks asynchronously using a background job queue
- Store analysis history, findings, and quality/security scores in **PostgreSQL**
- Present interactive dashboards and PR reports in a **React + Tailwind CSS** web app

## Planned Architecture

```text
React + Vite Frontend
        │
        ▼
Node.js + Express Backend (REST API, Auth, GitHub Integration, Job Queue)
        │
        ├──► PostgreSQL (Users, Repos, PRs, Jobs, Reviews, Findings)
        │
        └──► Python FastAPI AI Service (Semgrep, Gitleaks, Dependency Checks, Gemini AI)
```

## Project Structure

```text
CodeGuard-AI/
├── frontend/       # React + Vite + Tailwind CSS client (to be initialized)
├── backend/        # Node.js + Express API server (ES Modules)
│   ├── config/     # Database & environment configuration
│   ├── controllers/# HTTP request handlers
│   ├── middleware/ # Auth, validation, error handling
│   ├── models/     # Database query helpers / data access
│   ├── routes/     # Express route definitions
│   ├── services/   # Business logic & external integrations
│   └── utils/      # Shared utility functions
├── ai-service/     # Python FastAPI + Gemini analysis service (to be initialized)
├── docs/           # Architecture & learning documentation
├── docker/         # Container configs (optional for later deployment)
└── .gitignore      # Git ignore rules for Node, Python, and .env secrets
```

## Current Status

- [x] Root folder structure and `.gitignore` created
- [x] Express backend initialized (`backend/`) with `GET /` and `GET /api/health`
- [ ] Git repository initialization (`git init`) and initial commit
- [ ] Frontend initialization (`frontend/`)
- [ ] PostgreSQL schema & connection pool (`backend/config/`)
- [ ] Authentication, GitHub integration, AI service, and background jobs

## Local Development Setup (Backend)

1. Navigate to the backend folder:
   ```powershell
   cd backend
   ```
2. Install dependencies (already installed if `node_modules/` exists):
   ```powershell
   npm install
   ```
3. Ensure `backend/.env` exists (copy from `backend/.env.example` if needed):
   ```powershell
   Copy-Item .env.example .env
   ```
4. Start the development server:
   ```powershell
   npm run dev
   ```
5. Test the health endpoint:
   ```powershell
   Invoke-RestMethod -Uri http://localhost:5000/api/health
   ```
