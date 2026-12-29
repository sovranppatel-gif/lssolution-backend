import { AdminUser } from "../models/AdminUser.js";
import { getEnv } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  changeAdminPassword,
  clearAuthCookies,
  hashPassword,
  loginAdmin,
  requestPasswordReset,
  resetAdminPassword,
  revokeSession,
  rotateRefreshSession,
  setAuthCookies,
} from "../services/auth.service.js";
import { recordActivity } from "../services/activityLog.service.js";

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;

  const result = await loginAdmin({
    email,
    password,
    userAgent: req.get("user-agent") || "",
    ipAddress: req.ip || "",
  });

  setAuthCookies(res, result, req);

  await recordActivity({
    actor: result.admin,
    action: "auth:login",
    resourceType: "AdminUser",
    resourceId: result.admin._id,
    summary: `Admin logged in (${result.admin.email})`,
    req,
  });

  return sendSuccess(res, {
    message: result.admin.mustChangePassword
      ? "Login successful. Password change required before accessing CMS resources."
      : "Login successful",
    data: {
      admin: result.admin,
      csrfToken: result.csrfToken,
    },
  });
});

export const refreshSession = asyncHandler(async (req, res) => {
  const { REFRESH_COOKIE_NAME } = getEnv();
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!refreshToken) {
    throw new ApiError(401, "Refresh token missing");
  }

  const rotated = await rotateRefreshSession({
    refreshToken,
    userAgent: req.get("user-agent") || "",
    ipAddress: req.ip || "",
  });

  setAuthCookies(res, rotated, req);

  return sendSuccess(res, {
    message: "Session refreshed successfully",
    data: {
      admin: rotated.admin,
      csrfToken: rotated.csrfToken,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  if (req.admin?._id && req.sessionJti) {
    await revokeSession({ userId: req.admin._id, jti: req.sessionJti });
    await recordActivity({
      actor: req.admin,
      action: "auth:logout",
      resourceType: "AdminUser",
      resourceId: req.admin._id,
      summary: `Admin logged out (${req.admin.email})`,
      req,
    });
  }

  clearAuthCookies(res, req);

  return sendSuccess(res, {
    message: "Logged out successfully",
    data: null,
  });
});

export const me = asyncHandler(async (req, res) => {
  const { CSRF_COOKIE_NAME } = getEnv();
  return sendSuccess(res, {
    message: "Authenticated admin fetched successfully",
    data: {
      admin: req.admin,
      csrfToken: req.cookies?.[CSRF_COOKIE_NAME] || null,
    },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.validated.body;

  await changeAdminPassword({
    userId: req.admin._id,
    currentPassword,
    newPassword,
  });

  clearAuthCookies(res, req);

  await recordActivity({
    actor: req.admin,
    action: "auth:change_password",
    resourceType: "AdminUser",
    resourceId: req.admin._id,
    summary: `Password changed for ${req.admin.email}`,
    req,
  });

  return sendSuccess(res, {
    message: "Password updated successfully. Please log in again with your new password.",
    data: null,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.validated.body;
  const resetResult = await requestPasswordReset(email);

  if (resetResult.issued) {
    await recordActivity({
      actor: { _id: resetResult.adminId, email, role: "admin" },
      action: "auth:forgot_password",
      resourceType: "AdminUser",
      resourceId: resetResult.adminId,
      summary: `Password reset token generated for ${email}`,
      req,
    });
  }

  return sendSuccess(res, {
    message:
      "If an active administrator account matches that email, password reset instructions have been processed.",
    data: null,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.validated.body;
  const result = await resetAdminPassword({ token, newPassword });

  clearAuthCookies(res, req);

  await recordActivity({
    actor: { _id: result.adminId, email: result.email, role: "admin" },
    action: "auth:reset_password",
    resourceType: "AdminUser",
    resourceId: result.adminId,
    summary: `Password reset completed for ${result.email}`,
    req,
  });

  return sendSuccess(res, {
    message: "Password has been reset successfully. You may now log in.",
    data: null,
  });
});

/* Master Admin Only: Admin User Account Management */
export const listAdminUsers = asyncHandler(async (_req, res) => {
  const admins = await AdminUser.find({}).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, {
    message: "Admin users fetched successfully",
    data: admins,
  });
});

export const createAdminUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, status, mustChangePassword } =
    req.validated.body;

  const existing = await AdminUser.exists({ email });
  if (existing) {
    throw new ApiError(409, "An administrator account with this email already exists");
  }

  const passwordHash = await hashPassword(password);
  const created = await AdminUser.create({
    name,
    email,
    passwordHash,
    role,
    status,
    mustChangePassword,
  });

  await recordActivity({
    actor: req.admin,
    action: "admin:create",
    resourceType: "AdminUser",
    resourceId: created._id,
    summary: `Created admin user ${created.email} (${created.role})`,
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: "Administrator account created successfully",
    data: created.toJSON(),
  });
});

export const updateAdminUser = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.validated.body;

  const target = await AdminUser.findById(id);
  if (!target) {
    throw new ApiError(404, "Administrator account not found");
  }

  if (
    String(target._id) === String(req.admin._id) &&
    (updates.status === "inactive" ||
      (updates.role && updates.role !== "master_admin"))
  ) {
    throw new ApiError(
      400,
      "Master administrator cannot deactivate or demote their own active account"
    );
  }

  Object.assign(target, updates);
  if (updates.status === "inactive") {
    target.sessions = [];
  }
  await target.save();

  await recordActivity({
    actor: req.admin,
    action: "admin:update",
    resourceType: "AdminUser",
    resourceId: target._id,
    summary: `Updated admin account ${target.email}`,
    req,
  });

  return sendSuccess(res, {
    message: "Administrator account updated successfully",
    data: target.toJSON(),
  });
});
