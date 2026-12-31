-- 001_initial_schema.sql
-- Core normalized schema for CodeGuard AI

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'developer' CHECK (role IN ('developer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS github_accounts (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  github_user_id BIGINT NOT NULL UNIQUE,
  username VARCHAR(100) NOT NULL,
  avatar_url TEXT,
  access_token_encrypted TEXT NOT NULL,
  token_scope TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, github_user_id)
);

CREATE TABLE IF NOT EXISTS repositories (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  github_repo_id BIGINT NOT NULL,
  owner VARCHAR(100) NOT NULL,
  name VARCHAR(150) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  default_branch VARCHAR(100) NOT NULL DEFAULT 'main',
  language VARCHAR(80),
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  webhook_secret TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, github_repo_id)
);

CREATE TABLE IF NOT EXISTS pull_requests (
  id SERIAL PRIMARY KEY,
  repository_id INT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  github_pr_id BIGINT NOT NULL,
  pr_number INT NOT NULL,
  title TEXT NOT NULL,
  author VARCHAR(100) NOT NULL,
  state VARCHAR(20) NOT NULL CHECK (state IN ('open', 'closed', 'merged')),
  base_branch VARCHAR(100) NOT NULL,
  head_branch VARCHAR(100) NOT NULL,
  head_sha VARCHAR(64),
  html_url TEXT,
  additions INT NOT NULL DEFAULT 0,
  deletions INT NOT NULL DEFAULT 0,
  changed_files_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (repository_id, pr_number)
);

CREATE TABLE IF NOT EXISTS analysis_jobs (
  id SERIAL PRIMARY KEY,
  pull_request_id INT NOT NULL REFERENCES pull_requests(id) ON DELETE CASCADE,
  triggered_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'queued', 'running', 'completed', 'failed')),
  queue_job_id VARCHAR(120),
  attempts INT NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  pull_request_id INT NOT NULL REFERENCES pull_requests(id) ON DELETE CASCADE,
  analysis_job_id INT UNIQUE REFERENCES analysis_jobs(id) ON DELETE SET NULL,
  pr_summary TEXT,
  overall_summary TEXT,
  security_score NUMERIC(5,2) CHECK (security_score >= 0 AND security_score <= 100),
  quality_score NUMERIC(5,2) CHECK (quality_score >= 0 AND quality_score <= 100),
  total_findings INT NOT NULL DEFAULT 0,
  critical_count INT NOT NULL DEFAULT 0,
  high_count INT NOT NULL DEFAULT 0,
  medium_count INT NOT NULL DEFAULT 0,
  low_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS findings (
  id SERIAL PRIMARY KEY,
  review_id INT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  source VARCHAR(30) NOT NULL CHECK (source IN ('semgrep', 'gitleaks', 'npm_audit', 'pip_audit', 'eslint', 'ai')),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'potential' CHECK (verification_status IN ('verified', 'potential')),
  category VARCHAR(40) NOT NULL CHECK (category IN ('bug', 'security', 'code_quality', 'performance', 'code_smell', 'secret', 'dependency', 'logic')),
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  title VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL,
  line_number INT,
  rule_id VARCHAR(120),
  cwe_id VARCHAR(40),
  owasp_category VARCHAR(80),
  explanation TEXT NOT NULL,
  why_it_matters TEXT,
  evidence TEXT,
  suggested_fix TEXT,
  suggested_test TEXT,
  confidence NUMERIC(3,2) CHECK (confidence >= 0 AND confidence <= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_history (
  id SERIAL PRIMARY KEY,
  repository_id INT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  review_id INT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  security_score NUMERIC(5,2) NOT NULL,
  quality_score NUMERIC(5,2) NOT NULL,
  total_findings INT NOT NULL DEFAULT 0,
  critical_count INT NOT NULL DEFAULT 0,
  high_count INT NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_github_accounts_user_id ON github_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_repositories_user_id ON repositories(user_id);
CREATE INDEX IF NOT EXISTS idx_pull_requests_repository_id ON pull_requests(repository_id);
CREATE INDEX IF NOT EXISTS idx_analysis_jobs_pr_status ON analysis_jobs(pull_request_id, status);
CREATE INDEX IF NOT EXISTS idx_reviews_pull_request_id ON reviews(pull_request_id);
CREATE INDEX IF NOT EXISTS idx_findings_review_severity ON findings(review_id, severity);
CREATE INDEX IF NOT EXISTS idx_analysis_history_repo_recorded ON analysis_history(repository_id, recorded_at DESC);
