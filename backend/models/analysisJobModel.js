import { query } from "../config/db.js";

export async function createAnalysisJob({
  pullRequestId,
  triggeredByUserId,
  status = "pending",
}) {
  const sql = `
    INSERT INTO analysis_jobs (pull_request_id, triggered_by_user_id, status)
    VALUES ($1, $2, $3)
    RETURNING id, pull_request_id, triggered_by_user_id, status, attempts, error_message, started_at, completed_at, created_at
  `;
  const { rows } = await query(sql, [pullRequestId, triggeredByUserId, status]);
  return rows[0];
}

export async function findActiveJobForPullRequest(pullRequestId) {
  const sql = `
    SELECT id, pull_request_id, triggered_by_user_id, status, attempts, error_message, started_at, completed_at, created_at
    FROM analysis_jobs
    WHERE pull_request_id = $1 AND status IN ('pending', 'queued', 'running')
    ORDER BY id DESC
    LIMIT 1
  `;
  const { rows } = await query(sql, [pullRequestId]);
  return rows[0] || null;
}

export async function updateAnalysisJob(
  jobId,
  {
    status,
    queueJobId = null,
    errorMessage = null,
    startedAt = null,
    completedAt = null,
    incrementAttempts = false,
  }
) {
  const sql = `
    UPDATE analysis_jobs
    SET
      status = $2,
      queue_job_id = COALESCE($3, queue_job_id),
      error_message = $4,
      started_at = COALESCE($5, started_at),
      completed_at = COALESCE($6, completed_at),
      attempts = CASE WHEN $7 THEN attempts + 1 ELSE attempts END
    WHERE id = $1
    RETURNING id, pull_request_id, triggered_by_user_id, status, queue_job_id, attempts, error_message, started_at, completed_at, created_at
  `;
  const { rows } = await query(sql, [
    jobId,
    status,
    queueJobId,
    errorMessage,
    startedAt,
    completedAt,
    incrementAttempts,
  ]);
  return rows[0] || null;
}

export async function findAnalysisJobsByUserId(userId) {
  const sql = `
    SELECT
      aj.id,
      aj.pull_request_id,
      aj.status,
      aj.attempts,
      aj.error_message,
      aj.started_at,
      aj.completed_at,
      aj.created_at,
      pr.pr_number,
      pr.title AS pr_title,
      pr.author AS pr_author,
      pr.head_branch,
      pr.base_branch,
      r.id AS repository_id,
      r.full_name AS repository_full_name,
      rev.id AS review_id,
      rev.security_score,
      rev.quality_score,
      rev.total_findings
    FROM analysis_jobs aj
    INNER JOIN pull_requests pr ON pr.id = aj.pull_request_id
    INNER JOIN repositories r ON r.id = pr.repository_id
    LEFT JOIN reviews rev ON rev.analysis_job_id = aj.id
    WHERE r.user_id = $1
    ORDER BY aj.created_at DESC, aj.id DESC
    LIMIT 50
  `;
  const { rows } = await query(sql, [userId]);
  return rows;
}

export async function findAnalysisJobByIdForUser(jobId, userId) {
  const sql = `
    SELECT
      aj.id,
      aj.pull_request_id,
      aj.status,
      aj.attempts,
      aj.error_message,
      aj.started_at,
      aj.completed_at,
      aj.created_at,
      pr.pr_number,
      pr.title AS pr_title,
      pr.author AS pr_author,
      pr.head_branch,
      pr.base_branch,
      r.id AS repository_id,
      r.full_name AS repository_full_name
    FROM analysis_jobs aj
    INNER JOIN pull_requests pr ON pr.id = aj.pull_request_id
    INNER JOIN repositories r ON r.id = pr.repository_id
    WHERE aj.id = $1 AND r.user_id = $2
  `;
  const { rows } = await query(sql, [jobId, userId]);
  return rows[0] || null;
}
