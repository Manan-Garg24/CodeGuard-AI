import { query } from "../config/db.js";

export async function findGitHubAccountByUserId(userId) {
  const sql = `
    SELECT id, user_id, github_user_id, username, avatar_url, token_scope, created_at, updated_at
    FROM github_accounts
    WHERE user_id = $1
    ORDER BY updated_at DESC
    LIMIT 1
  `;
  const { rows } = await query(sql, [userId]);
  return rows[0] || null;
}

export async function findGitHubCredentialsByUserId(userId) {
  const sql = `
    SELECT id, user_id, github_user_id, username, access_token_encrypted
    FROM github_accounts
    WHERE user_id = $1
    ORDER BY updated_at DESC
    LIMIT 1
  `;
  const { rows } = await query(sql, [userId]);
  return rows[0] || null;
}

export async function findGitHubAccountByGitHubId(githubUserId) {
  const sql = `
    SELECT id, user_id, github_user_id, username
    FROM github_accounts
    WHERE github_user_id = $1
  `;
  const { rows } = await query(sql, [githubUserId]);
  return rows[0] || null;
}

export async function upsertGitHubAccount({
  userId,
  githubUserId,
  username,
  avatarUrl,
  accessTokenEncrypted,
  tokenScope,
}) {
  const sql = `
    INSERT INTO github_accounts (
      user_id, github_user_id, username, avatar_url, access_token_encrypted, token_scope
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    ON CONFLICT (user_id, github_user_id)
    DO UPDATE SET
      username = EXCLUDED.username,
      avatar_url = EXCLUDED.avatar_url,
      access_token_encrypted = EXCLUDED.access_token_encrypted,
      token_scope = EXCLUDED.token_scope,
      updated_at = NOW()
    RETURNING id, user_id, github_user_id, username, avatar_url, token_scope, created_at, updated_at
  `;
  const { rows } = await query(sql, [
    userId,
    githubUserId,
    username,
    avatarUrl,
    accessTokenEncrypted,
    tokenScope,
  ]);
  return rows[0];
}

export async function deleteGitHubAccountByUserId(userId) {
  const sql = "DELETE FROM github_accounts WHERE user_id = $1";
  const result = await query(sql, [userId]);
  return result.rowCount > 0;
}
