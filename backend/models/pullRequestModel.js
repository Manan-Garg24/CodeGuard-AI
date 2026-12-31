import { query } from "../config/db.js";

const PR_COLUMNS = `
  id, repository_id, github_pr_id, pr_number, title, author, state,
  base_branch, head_branch, head_sha, html_url,
  additions, deletions, changed_files_count, created_at, updated_at
`;

export async function upsertPullRequest({
  repositoryId,
  githubPrId,
  prNumber,
  title,
  author,
  state,
  baseBranch,
  headBranch,
  headSha = null,
  htmlUrl = null,
  additions = 0,
  deletions = 0,
  changedFilesCount = 0,
}) {
  const sql = `
    INSERT INTO pull_requests (
      repository_id, github_pr_id, pr_number, title, author, state,
      base_branch, head_branch, head_sha, html_url,
      additions, deletions, changed_files_count
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    ON CONFLICT (repository_id, pr_number)
    DO UPDATE SET
      title = EXCLUDED.title,
      author = EXCLUDED.author,
      state = EXCLUDED.state,
      base_branch = EXCLUDED.base_branch,
      head_branch = EXCLUDED.head_branch,
      head_sha = EXCLUDED.head_sha,
      html_url = EXCLUDED.html_url,
      additions = CASE WHEN EXCLUDED.additions > 0 THEN EXCLUDED.additions ELSE pull_requests.additions END,
      deletions = CASE WHEN EXCLUDED.deletions > 0 THEN EXCLUDED.deletions ELSE pull_requests.deletions END,
      changed_files_count = CASE WHEN EXCLUDED.changed_files_count > 0 THEN EXCLUDED.changed_files_count ELSE pull_requests.changed_files_count END,
      updated_at = NOW()
    RETURNING ${PR_COLUMNS}
  `;
  const { rows } = await query(sql, [
    repositoryId,
    githubPrId,
    prNumber,
    title,
    author,
    state,
    baseBranch,
    headBranch,
    headSha,
    htmlUrl,
    additions,
    deletions,
    changedFilesCount,
  ]);
  return rows[0];
}

export async function findPullRequestsByRepositoryId(repositoryId) {
  const sql = `
    SELECT ${PR_COLUMNS}
    FROM pull_requests
    WHERE repository_id = $1
    ORDER BY pr_number DESC
  `;
  const { rows } = await query(sql, [repositoryId]);
  return rows;
}
