import { query } from "../config/db.js";

const PUBLIC_USER_COLUMNS = "id, name, email, role, created_at, updated_at";

export async function createUser({ name, email, passwordHash, role = "developer" }) {
  const sql = `
    INSERT INTO users (name, email, password_hash, role)
    VALUES ($1, $2, $3, $4)
    RETURNING ${PUBLIC_USER_COLUMNS}
  `;
  const { rows } = await query(sql, [name, email.toLowerCase(), passwordHash, role]);
  return rows[0];
}

export async function findUserByEmail(email) {
  const sql = `
    SELECT id, name, email, password_hash, role, created_at, updated_at
    FROM users
    WHERE email = $1
  `;
  const { rows } = await query(sql, [email.toLowerCase()]);
  return rows[0] || null;
}

export async function findUserById(id) {
  const sql = `
    SELECT ${PUBLIC_USER_COLUMNS}
    FROM users
    WHERE id = $1
  `;
  const { rows } = await query(sql, [id]);
  return rows[0] || null;
}

export async function updateUserName(id, name) {
  const sql = `
    UPDATE users
    SET name = $1, updated_at = NOW()
    WHERE id = $2
    RETURNING ${PUBLIC_USER_COLUMNS}
  `;
  const { rows } = await query(sql, [name, id]);
  return rows[0] || null;
}
