import { AdminUser } from "../models/AdminUser.js";
import { getEnv } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { verifyAccessToken } from "../services/auth.service.js";

function extractAccessToken(req) {
  const { COOKIE_NAME } = getEnv();
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }

  const authHeader = req.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

async function resolveAdminFromRequest(req) {
  const token = extractAccessToken(req);
  if (!token) {
    return null;
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired authentication session");
  }

  const admin = await AdminUser.findById(payload.sub).select("+sessions");
  if (!admin) {
    throw new ApiError(401, "Authentication session is no longer valid");
  }

  if (admin.status !== "active") {
    throw new ApiError(403, "Admin account is inactive");
  }

  const now = new Date();
  const activeSession = (admin.sessions || []).find(
    (s) => s.jti === payload.jti && s.expiresAt > now
  );
  if (!activeSession) {
    throw new ApiError(401, "Session has been revoked or expired");
  }

  if (admin.passwordChangedAt) {
    const changedAtSec = Math.floor(admin.passwordChangedAt.getTime() / 1000);
    if (payload.iat && payload.iat < changedAtSec) {
      throw new ApiError(401, "Session invalidated after password change");
    }
  }

  const adminObj = admin.toObject();
  delete adminObj.sessions;
  return { admin: adminObj, jti: payload.jti };
}

export async function authenticate(req, _res, next) {
  try {
    const resolved = await resolveAdminFromRequest(req);
    if (!resolved) {
      return next(new ApiError(401, "Authentication required"));
    }
    req.admin = resolved.admin;
    req.sessionJti = resolved.jti;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuthenticate(req, _res, next) {
  try {
    const resolved = await resolveAdminFromRequest(req);
    if (resolved) {
      req.admin = resolved.admin;
      req.sessionJti = resolved.jti;
    }
    return next();
  } catch {
    return next();
  }
}

export function enforcePasswordChanged(req, _res, next) {
  if (req.admin?.mustChangePassword) {
    return next(
      new ApiError(
        403,
        "Initial password change required before accessing CMS resources"
      )
    );
  }
  return next();
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.admin) {
      return next(new ApiError(401, "Authentication required"));
    }
    if (!allowedRoles.includes(req.admin.role)) {
      return next(
        new ApiError(403, "Insufficient permissions to perform this action")
      );
    }
    return next();
  };
}

export const ROLE_GROUPS = {
  ALL_ADMINS: ["master_admin", "admin", "editor", "content_manager"],
  PUBLISHERS: ["master_admin", "admin", "content_manager"],
  SENIOR_ADMINS: ["master_admin", "admin"],
  MASTER_ONLY: ["master_admin"],
};
