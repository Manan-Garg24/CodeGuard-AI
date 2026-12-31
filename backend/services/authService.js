import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {
  createUser,
  findUserByEmail,
  findUserById,
  updateUserName,
} from "../models/userModel.js";
import { AppError } from "../utils/appError.js";

const BCRYPT_ROUNDS = 12;

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new AppError("Server authentication is not properly configured.", 500);
  }
  return secret;
}

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

function sanitizeUser(user) {
  const { password_hash: _removed, ...publicUser } = user;
  return publicUser;
}

export async function registerUser({ name, email, password }) {
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new AppError("An account with this email already exists.", 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await createUser({ name, email, passwordHash });
  const token = signAccessToken(user);

  return { user, token };
}

export async function loginUser({ email, password }) {
  const user = await findUserByEmail(email);
  if (!user) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError("Invalid email or password.", 401);
  }

  const safeUser = sanitizeUser(user);
  const token = signAccessToken(safeUser);

  return { user: safeUser, token };
}

export async function getUserProfile(userId) {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError("User not found.", 404);
  }
  return user;
}

export async function updateUserProfile(userId, { name }) {
  const updated = await updateUserName(userId, name);
  if (!updated) {
    throw new AppError("User not found.", 404);
  }
  return updated;
}
