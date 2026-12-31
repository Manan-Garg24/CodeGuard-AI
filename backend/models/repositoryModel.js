import { query } from "../config/db.js";

const REPO_COLUMNS = `
  id, user_id, github_repo_id, owner, name, full_name,
  default_branch, language, is_private, is_active, created_at, updated_at
`;

export async function upsertRepository({
  userId,
  githubRepoId,
  owner,
  name,
  fullName,
  defaultBranch = "main",
  language = null,
  isPrivate = false,
}) {
  const sql = `
    INSERT INTO repositories (
      user_id, github_repo_id, owner, name, full_name, default_branch, language, is_private, is_active
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
    ON CONFLICT (user_id, github_repo_id)
    DO UPDATE SET
      owner = EXCLUDED.owner,
      name = EXCLUDED.name,
      full_name = EXCLUDED.full_name,
      default_branch = EXCLUDED.default_branch,
      language = EXCLUDED.language,
      is_private = EXCLUDED.is_private,
      is_active = TRUE,
      updated_at = NOW()
    RETURNING ${REPO_COLUMNS}
  `;
  const { rows } = await query(sql, [
    userId,
    githubRepoId,
    owner,
    name,
    fullName,
    defaultBranch,
    language,
    isPrivate,
  ]);
  return rows[0];
}

export async function findRepositoriesByUserId(userId) {
  const sql = `
    SELECT ${REPO_COLUMNS}
    FROM repositories
    WHERE user_id = $1
    ORDER BY updated_at DESC, id DESC
  `;
  const { rows } = await query(sql, [userId]);
  return rows;
}

export async function findRepositoryByIdForUser(repoId, userId) {
  const sql = `
    SELECT ${REPO_COLUMNS}
    FROM repositories
    WHERE id = $1 AND user_id = $2
  `;
  const { rows } = await query(sql, [repoId, userId]);
  return rows[0] || null;
}

export async function updateRepositoryActive(repoId, userId, isActive) {
  const sql = `
    UPDATE repositories
    SET is_active = $1, updated_at = NOW()
    WHERE id = $2 AND user_id = $3
    RETURNING ${REPO_COLUMNS}
  `;
  const { rows } = await query(sql, [isActive, repoId, userId]);
  return rows[0] || null;
}
