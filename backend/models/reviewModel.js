import pool, { query } from "../config/db.js";

export async function saveReviewReportTransaction({
  repositoryId,
  pullRequestId,
  analysisJobId,
  prSummary,
  overallSummary,
  securityScore,
  qualityScore,
  counts,
  findings,
}) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const reviewSql = `
      INSERT INTO reviews (
        pull_request_id, analysis_job_id, pr_summary, overall_summary,
        security_score, quality_score, total_findings,
        critical_count, high_count, medium_count, low_count
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING id, pull_request_id, analysis_job_id, pr_summary, overall_summary,
        security_score, quality_score, total_findings,
        critical_count, high_count, medium_count, low_count, created_at
    `;
    const { rows: reviewRows } = await client.query(reviewSql, [
      pullRequestId,
      analysisJobId,
      prSummary,
      overallSummary,
      securityScore,
      qualityScore,
      counts.total,
      counts.critical,
      counts.high,
      counts.medium,
      counts.low,
    ]);
    const review = reviewRows[0];

    const findingSql = `
      INSERT INTO findings (
        review_id, source, verification_status, category, severity,
        title, file_path, line_number, rule_id, cwe_id, owasp_category,
        explanation, why_it_matters, evidence, suggested_fix, suggested_test, confidence
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
    `;

    for (const f of findings) {
      await client.query(findingSql, [
        review.id,
        f.source,
        f.verification_status || "potential",
        f.category,
        f.severity,
        f.title,
        f.file_path,
        f.line_number ?? null,
        f.rule_id ?? null,
        f.cwe_id ?? null,
        f.owasp_category ?? null,
        f.explanation,
        f.why_it_matters ?? null,
        f.evidence ?? null,
        f.suggested_fix ?? null,
        f.suggested_test ?? null,
        f.confidence ?? null,
      ]);
    }

    await client.query(
      `
      INSERT INTO analysis_history (
        repository_id, review_id, security_score, quality_score,
        total_findings, critical_count, high_count
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      `,
      [
        repositoryId,
        review.id,
        securityScore,
        qualityScore,
        counts.total,
        counts.critical,
        counts.high,
      ]
    );

    await client.query("COMMIT");
    return review;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function findReviewByJobIdForUser(jobId, userId) {
  const reviewSql = `
    SELECT
      rev.id,
      rev.pull_request_id,
      rev.analysis_job_id,
      rev.pr_summary,
      rev.overall_summary,
      rev.security_score,
      rev.quality_score,
      rev.total_findings,
      rev.critical_count,
      rev.high_count,
      rev.medium_count,
      rev.low_count,
      rev.created_at
    FROM reviews rev
    INNER JOIN pull_requests pr ON pr.id = rev.pull_request_id
    INNER JOIN repositories r ON r.id = pr.repository_id
    WHERE rev.analysis_job_id = $1 AND r.user_id = $2
  `;
  const { rows: reviewRows } = await query(reviewSql, [jobId, userId]);
  const review = reviewRows[0];
  if (!review) return null;

  const findingsSql = `
    SELECT
      id, source, verification_status, category, severity,
      title, file_path, line_number, rule_id, cwe_id, owasp_category,
      explanation, why_it_matters, evidence, suggested_fix, suggested_test,
      confidence, created_at
    FROM findings
    WHERE review_id = $1
    ORDER BY
      CASE severity
        WHEN 'critical' THEN 1
        WHEN 'high' THEN 2
        WHEN 'medium' THEN 3
        WHEN 'low' THEN 4
        ELSE 5
      END,
      id ASC
  `;
  const { rows: findings } = await query(findingsSql, [review.id]);
  return { ...review, findings };
}

export async function findFindingsForUser(userId, { severity, category, source } = {}) {
  const conditions = ["r.user_id = $1"];
  const params = [userId];

  if (severity) {
    params.push(severity);
    conditions.push(`f.severity = $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`f.category = $${params.length}`);
  }
  if (source) {
    params.push(source);
    conditions.push(`f.source = $${params.length}`);
  }

  const sql = `
    SELECT
      f.id,
      f.review_id,
      f.source,
      f.verification_status,
      f.category,
      f.severity,
      f.title,
      f.file_path,
      f.line_number,
      f.rule_id,
      f.cwe_id,
      f.owasp_category,
      f.explanation,
      f.why_it_matters,
      f.evidence,
      f.suggested_fix,
      f.suggested_test,
      f.confidence,
      f.created_at,
      pr.pr_number,
      pr.title AS pr_title,
      r.full_name AS repository_full_name
    FROM findings f
    INNER JOIN reviews rev ON rev.id = f.review_id
    INNER JOIN pull_requests pr ON pr.id = rev.pull_request_id
    INNER JOIN repositories r ON r.id = pr.repository_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY f.created_at DESC, f.id DESC
    LIMIT 100
  `;
  const { rows } = await query(sql, params);
  return rows;
}

export async function getDashboardStatsForUser(userId) {
  const summarySql = `
    SELECT
      (SELECT COUNT(*)::int FROM repositories WHERE user_id = $1) AS total_repositories,
      (
        SELECT COUNT(*)::int
        FROM analysis_jobs aj
        INNER JOIN pull_requests pr ON pr.id = aj.pull_request_id
        INNER JOIN repositories r ON r.id = pr.repository_id
        WHERE r.user_id = $1 AND aj.status = 'completed'
      ) AS completed_analyses,
      COALESCE(SUM(rev.total_findings), 0)::int AS total_findings,
      COALESCE(SUM(rev.critical_count), 0)::int AS critical_findings,
      COALESCE(SUM(rev.high_count), 0)::int AS high_findings,
      COALESCE(SUM(rev.medium_count), 0)::int AS medium_findings,
      COALESCE(SUM(rev.low_count), 0)::int AS low_findings,
      ROUND(AVG(rev.security_score), 1) AS avg_security_score,
      ROUND(AVG(rev.quality_score), 1) AS avg_quality_score
    FROM reviews rev
    INNER JOIN pull_requests pr ON pr.id = rev.pull_request_id
    INNER JOIN repositories r ON r.id = pr.repository_id
    WHERE r.user_id = $1
  `;

  const trendsSql = `
    SELECT
      ah.id,
      r.full_name AS repository_full_name,
      pr.pr_number,
      ah.security_score::float AS security_score,
      ah.quality_score::float AS quality_score,
      ah.total_findings,
      ah.recorded_at
    FROM analysis_history ah
    INNER JOIN repositories r ON r.id = ah.repository_id
    INNER JOIN reviews rev ON rev.id = ah.review_id
    INNER JOIN pull_requests pr ON pr.id = rev.pull_request_id
    WHERE r.user_id = $1
    ORDER BY ah.recorded_at DESC, ah.id DESC
    LIMIT 15
  `;

  const recentSql = `
    SELECT
      aj.id AS job_id,
      aj.status,
      aj.created_at,
      r.full_name AS repository_full_name,
      pr.pr_number,
      pr.title AS pr_title,
      rev.security_score::float AS security_score,
      rev.quality_score::float AS quality_score,
      rev.total_findings
    FROM analysis_jobs aj
    INNER JOIN pull_requests pr ON pr.id = aj.pull_request_id
    INNER JOIN repositories r ON r.id = pr.repository_id
    LEFT JOIN reviews rev ON rev.analysis_job_id = aj.id
    WHERE r.user_id = $1
    ORDER BY aj.created_at DESC, aj.id DESC
    LIMIT 5
  `;

  const [summaryRes, trendsRes, recentRes] = await Promise.all([
    query(summarySql, [userId]),
    query(trendsSql, [userId]),
    query(recentSql, [userId]),
  ]);

  return {
    summary: summaryRes.rows[0],
    trends: trendsRes.rows.reverse(),
    recentAnalyses: recentRes.rows,
  };
}
