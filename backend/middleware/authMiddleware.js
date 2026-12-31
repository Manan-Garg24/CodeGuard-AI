import jwt from "jsonwebtoken";
import { findUserById } from "../models/userModel.js";
import { getJwtSecret } from "../services/authService.js";
import { AppError } from "../utils/appError.js";

export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      throw new AppError("Authentication token is required.", 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError("Authentication token is required.", 401);
    }

    const payload = jwt.verify(token, getJwtSecret());
    const user = await findUserById(payload.sub);

    if (!user) {
      throw new AppError("User account no longer exists.", 401);
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }
    return next(new AppError("Invalid or expired authentication token.", 401));
  }
}
