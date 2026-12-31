import {
  getUserProfile,
  loginUser,
  registerUser,
  updateUserProfile,
} from "../services/authService.js";

export async function register(req, res, next) {
  try {
    const result = await registerUser(req.body);
    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginUser(req.body);
    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export function logout(_req, res) {
  return res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
}

export async function getMe(req, res, next) {
  try {
    const user = await getUserProfile(req.user.id);
    return res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    const user = await updateUserProfile(req.user.id, req.body);
    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}
