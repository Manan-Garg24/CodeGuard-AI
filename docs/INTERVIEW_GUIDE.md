# CodeGuard AI — Placement Interview Preparation Guide

## Resume Project Summary
**CodeGuard AI — AI-Powered GitHub PR Review & Security Platform**
- Built a 3-tier full-stack platform using **React, Vite, Tailwind CSS, Recharts, Node.js/Express, PostgreSQL, and Python FastAPI**.
- Integrated **GitHub OAuth / PAT** with **AES-256-GCM** token encryption at rest and **HMAC-SHA256** webhook signature verification.
- Orchestrated deterministic static analysis (**Semgrep**), secret scanning & masking (**Gitleaks**), and structured **Gemini AI** reviews validated by **Pydantic**, with a hybrid **BullMQ/Redis + PostgreSQL** retry/deduplication queue.

## Architecture Questions & Answers

1. **Why separate the Node.js Express backend and Python FastAPI AI service?**
   Python is the ecosystem standard for AI SDKs, Pydantic validation, and security tooling like Semgrep, while Node.js excels at REST APIs, webhooks, and JSON workflows alongside React. Separating them over HTTP (`X-API-Key` authenticated) isolates crashes, dependencies, and scaling.

2. **How do you prevent secrets from leaking into PostgreSQL logs or AI prompts?**
   - GitHub access tokens are encrypted at rest with `aes-256-gcm` (`backend/utils/cryptoUtils.js`) and never returned to the frontend.
   - Gitleaks detects hardcoded credentials in PR diffs and masks values (`AKIA***99`, `ghp_***ef`) in stored evidence.
   - `redact_secrets()` strips known token formats before diffs are included in Gemini prompts.

3. **Why shouldn't you execute cloned repository code on your analysis server?**
   Pull requests from forks or untrusted contributors can contain malicious `postinstall` scripts or arbitrary code. CodeGuard AI materializes only changed diff lines inside an isolated temporary directory (`tempfile.TemporaryDirectory`) and runs static/pattern scanners (`Semgrep`, `Gitleaks`) without ever running `npm install` or executing repo code.

4. **How are Security and Quality Scores calculated?**
   Both start at `100`. Security, Secret, and Dependency findings deduct `25/15/8/3` (Critical/High/Medium/Low) from Security Score; Bug, Logic, Performance, and Code Quality findings deduct `20/12/6/2` from Quality Score, clamped to `[0, 100]`.

5. **How do you handle background jobs without forcing Redis locally on Windows?**
   `backend/services/queueService.js` abstracts job enqueueing: if `REDIS_URL` is configured, it uses **BullMQ + Redis** (`attempts: 3`, exponential backoff, job deduplication); if `REDIS_URL` is unset, it uses a **PostgreSQL-backed durable queue** with active-job deduplication (`findActiveJobForPullRequest`) and retry backoff.

6. **How do you verify GitHub Webhooks securely?**
   Express captures the raw request buffer (`req.rawBody`), computes an `HMAC-SHA256` digest using `GITHUB_WEBHOOK_SECRET`, and compares it to `X-Hub-Signature-256` using constant-time `crypto.timingSafeEqual` to prevent timing attacks.

7. **How do you handle AI unreliability?**
   Gemini output is requested in JSON mode, validated strictly with Pydantic (`AiReviewPayload`), tagged as `verification_status: "potential"` (distinct from `"verified"` deterministic scanner findings), and gracefully falls back to deterministic findings on timeouts, `429` rate limits, or invalid JSON.
