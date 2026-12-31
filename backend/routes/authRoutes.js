import express from "express";
import {
  getMe,
  login,
  logout,
  register,
  updateMe,
} from "../controllers/authController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../validators/authValidator.js";

const router = express.Router();

router.post("/register", validateBody(registerSchema), register);
router.post("/login", validateBody(loginSchema), login);
router.post("/logout", logout);
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, validateBody(updateProfileSchema), updateMe);

export default router;
