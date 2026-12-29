import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { AdminUser } from "../models/AdminUser.js";
import { getEnv } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const BCRYPT_COST = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const MAX_CONCURRENT_SESSIONS = 10;

function parseExpiryToMs(expiry, fallbackMs) {
  const match = String(expiry || "").trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return amount * (multipliers[unit] || 60000);
}

export function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, BCRYPT_COST);
}

export async function verifyPassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) return false;
  return bcrypt.compare(plainPassword, passwordHash);
}

export function generateCsrfToken() {
  return crypto.randomBytes(24).toString("hex");
}

export function issueTokenPair({ userId, role, jti }) {
  const {
    JWT_ACCESS_SECRET,
    JWT_REFRESH_SECRET,
    JWT_ACCESS_EXPIRES_IN,
    JWT_REFRESH_EXPIRES_IN,
  } = getEnv();

  const accessToken = jwt.sign(
    { sub: String(userId), role, jti, type: "access" },
    JWT_ACCESS_SECRET,
    { expiresIn: JWT_ACCESS_EXPIRES_IN, algorithm: "HS256" }
  );

  const refreshToken = jwt.sign(
    { sub: String(userId), role, jti, type: "refresh" },
    JWT_REFRESH_SECRET,
    { expiresIn: JWT_REFRESH_EXPIRES_IN, algorithm: "HS256" }
  );

  return {
    accessToken,
    refreshToken,
    accessMaxAgeMs: parseExpiryToMs(JWT_ACCESS_EXPIRES_IN, 15 * 60 * 1000),
    refreshMaxAgeMs: parseExpiryToMs(JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000),
  };
}

export function verifyAccessToken(token) {
  const { JWT_ACCESS_SECRET } = getEnv();
  const payload = jwt.verify(token, JWT_ACCESS_SECRET, { algorithms: ["HS256"] });
  if (payload.type !== "access" || !payload.sub || !payload.jti) {
    throw new ApiError(401, "Invalid session token");
  }
  return payload;
}

export function verifyRefreshToken(token) {
  const { JWT_REFRESH_SECRET } = getEnv();
  const payload = jwt.verify(token, JWT_REFRESH_SECRET, { algorithms: ["HS256"] });
  if (payload.type !== "refresh" || !payload.sub || !payload.jti) {
    throw new ApiError(401, "Invalid refresh token");
  }
  return payload;
}

function sanitizeCookieDomain(rawDomain) {
  if (!rawDomain) return undefined;
  let cleaned = String(rawDomain)
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .split(":")[0]
    .toLowerCase();
  if (!cleaned || cleaned === ".vercel.app" || cleaned === "vercel.app") {
    return undefined;
  }
  return cleaned;
}

function resolveAuthCookiePolicy(req = null) {
  const {
    COOKIE_DOMAIN,
    COOKIE_SAMESITE,
    IS_PRODUCTION,
  } = getEnv();

  const forwardedProto = String(req?.get?.("x-forwarded-proto") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const isHttps = Boolean(IS_PRODUCTION || req?.secure || forwardedProto === "https");

  const domain = sanitizeCookieDomain(COOKIE_DOMAIN);
  let sameSite = String(COOKIE_SAMESITE || (isHttps ? "none" : "lax"))
    .trim()
    .toLowerCase();

  if (!["lax", "strict", "none"].includes(sameSite)) {
    sameSite = isHttps ? "none" : "lax";
  }

  // Detect cross-site HTTPS requests (e.g. lssolutions-frontend-*.vercel.app -> lssolution-backend.vercel.app)
  const originHeader = req?.get?.("origin") || "";
  const reqHost = String(req?.get?.("x-forwarded-host") || req?.get?.("host") || "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();

  let originHost = "";
  if (originHeader) {
    try {
      originHost = new URL(originHeader).hostname.toLowerCase();
    } catch {
      originHost = "";
    }
  }

  const sharesCustomDomain = Boolean(
    domain &&
      originHost &&
      reqHost &&
      (originHost === domain.replace(/^\./, "") || originHost.endsWith(domain.startsWith(".") ? domain : `.${domain}`)) &&
      (reqHost === domain.replace(/^\./, "") || reqHost.endsWith(domain.startsWith(".") ? domain : `.${domain}`))
  );

  const isCrossSiteRequest = Boolean(
    originHost && reqHost && originHost !== reqHost && !sharesCustomDomain
  );

  if (isHttps && (isCrossSiteRequest || (!domain && IS_PRODUCTION))) {
    // Browsers drop or withhold SameSite=Lax cookies on cross-site fetch() requests
    if (sameSite !== "none") {
      sameSite = "none";
    }
  }

  // Browser spec requires Secure=true whenever SameSite=None
  const secure = sameSite === "none" ? true : isHttps;

  return {
    domain,
    sameSite,
    secure,
  };
}

export function setAuthCookies(
  res,
  { accessToken, refreshToken, csrfToken, accessMaxAgeMs, refreshMaxAgeMs },
  req = res?.req || null
) {
  const {
    COOKIE_NAME,
    REFRESH_COOKIE_NAME,
    CSRF_COOKIE_NAME,
  } = getEnv();

  const { domain, sameSite, secure } = resolveAuthCookiePolicy(req);

  const baseCookie = {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    ...(domain ? { domain } : {}),
  };

  res.cookie(COOKIE_NAME, accessToken, {
    ...baseCookie,
    maxAge: accessMaxAgeMs,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseCookie,
    maxAge: refreshMaxAgeMs,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure,
    sameSite,
    path: "/",
    ...(domain ? { domain } : {}),
    maxAge: refreshMaxAgeMs,
  });
}

export function clearAuthCookies(res, req = res?.req || null) {
  const {
    COOKIE_NAME,
    REFRESH_COOKIE_NAME,
    CSRF_COOKIE_NAME,
  } = getEnv();

  const { domain, sameSite, secure } = resolveAuthCookiePolicy(req);

  const opts = {
    path: "/",
    secure,
    sameSite,
    ...(domain ? { domain } : {}),
  };

  res.clearCookie(COOKIE_NAME, { ...opts, httpOnly: true });
  res.clearCookie(REFRESH_COOKIE_NAME, { ...opts, httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...opts, httpOnly: false });
}

export async function loginAdmin({ email, password, userAgent = "", ipAddress = "" }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const admin = await AdminUser.findOne({ email: normalizedEmail }).select(
    "+passwordHash +sessions"
  );

  // Generic message to prevent user enumeration
  const genericError = new ApiError(401, "Invalid email or password");

  if (!admin) {
    throw genericError;
  }

  if (admin.status !== "active") {
    throw new ApiError(403, "Account is inactive. Contact the Master Administrator.");
  }

  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    throw new ApiError(
      429,
      "Account temporarily locked due to repeated failed login attempts. Try again later."
    );
  }

  const isMatch = await verifyPassword(password, admin.passwordHash);
  if (!isMatch) {
    admin.failedLoginAttempts = (admin.failedLoginAttempts || 0) + 1;
    if (admin.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      admin.lockedUntil = new Date(Date.now() + LOCKOUT_MS);
    }
    await admin.save();
    throw genericError;
  }

  const jti = crypto.randomUUID();
  const tokens = issueTokenPair({ userId: admin._id, role: admin.role, jti });
  const csrfToken = generateCsrfToken();

  const now = new Date();
  const prunedSessions = (admin.sessions || []).filter(
    (s) => s.expiresAt && s.expiresAt > now
  );
  prunedSessions.push({
    jti,
    refreshTokenHash: sha256(tokens.refreshToken),
    expiresAt: new Date(Date.now() + tokens.refreshMaxAgeMs),
    userAgent: String(userAgent || "").slice(0, 250),
    ipAddress: String(ipAddress || "").slice(0, 64),
    createdAt: now,
  });

  admin.sessions = prunedSessions.slice(-MAX_CONCURRENT_SESSIONS);
  admin.failedLoginAttempts = 0;
  admin.lockedUntil = null;
  admin.lastLoginAt = now;
  await admin.save();

  const safeAdmin = await AdminUser.findById(admin._id).lean();
  return {
    admin: safeAdmin,
    jti,
    csrfToken,
    ...tokens,
  };
}

export async function rotateRefreshSession({ refreshToken, userAgent = "", ipAddress = "" }) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new ApiError(401, "Invalid or expired refresh session");
  }

  const admin = await AdminUser.findById(payload.sub).select("+sessions");
  if (!admin || admin.status !== "active") {
    throw new ApiError(401, "Session is no longer active");
  }

  const now = new Date();
  const tokenHash = sha256(refreshToken);
  const existing = (admin.sessions || []).find(
    (s) =>
      s.jti === payload.jti &&
      s.refreshTokenHash === tokenHash &&
      s.expiresAt > now
  );

  if (!existing) {
    // Possible token reuse or revoked session -> revoke all sessions defensively
    admin.sessions = [];
    await admin.save();
    throw new ApiError(401, "Refresh session revoked or expired");
  }

  const nextJti = crypto.randomUUID();
  const tokens = issueTokenPair({ userId: admin._id, role: admin.role, jti: nextJti });
  const csrfToken = generateCsrfToken();

  admin.sessions = admin.sessions
    .filter((s) => s.jti !== payload.jti && s.expiresAt > now)
    .concat({
      jti: nextJti,
      refreshTokenHash: sha256(tokens.refreshToken),
      expiresAt: new Date(Date.now() + tokens.refreshMaxAgeMs),
      userAgent: String(userAgent || "").slice(0, 250),
      ipAddress: String(ipAddress || "").slice(0, 64),
      createdAt: now,
    })
    .slice(-MAX_CONCURRENT_SESSIONS);

  await admin.save();
  const safeAdmin = await AdminUser.findById(admin._id).lean();

  return {
    admin: safeAdmin,
    jti: nextJti,
    csrfToken,
    ...tokens,
  };
}

export async function revokeSession({ userId, jti }) {
  if (!userId || !jti) return;
  await AdminUser.updateOne(
    { _id: userId },
    { $pull: { sessions: { jti } } }
  );
}

export async function revokeAllSessions(userId) {
  if (!userId) return;
  await AdminUser.updateOne({ _id: userId }, { $set: { sessions: [] } });
}

export async function changeAdminPassword({ userId, currentPassword, newPassword }) {
  const admin = await AdminUser.findById(userId).select("+passwordHash +sessions");
  if (!admin) {
    throw new ApiError(404, "Admin user not found");
  }

  const matches = await verifyPassword(currentPassword, admin.passwordHash);
  if (!matches) {
    throw new ApiError(401, "Current password is incorrect");
  }

  if (currentPassword === newPassword) {
    throw new ApiError(422, "New password must differ from current password");
  }

  admin.passwordHash = await hashPassword(newPassword);
  admin.mustChangePassword = false;
  admin.passwordChangedAt = new Date();
  admin.sessions = [];
  await admin.save();

  return { updatedAt: admin.passwordChangedAt };
}

export async function requestPasswordReset(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const admin = await AdminUser.findOne({ email: normalizedEmail, status: "active" }).select(
    "+passwordResetTokenHash +passwordResetExpiresAt"
  );

  if (!admin) {
    return { issued: false };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  admin.passwordResetTokenHash = sha256(rawToken);
  admin.passwordResetExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await admin.save();

  return {
    issued: true,
    rawToken,
    expiresAt: admin.passwordResetExpiresAt,
    adminId: admin._id,
  };
}

export async function resetAdminPassword({ token, newPassword }) {
  const tokenHash = sha256(token);
  const now = new Date();

  const admin = await AdminUser.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: now },
    status: "active",
  }).select("+passwordHash +sessions +passwordResetTokenHash +passwordResetExpiresAt");

  if (!admin) {
    throw new ApiError(400, "Invalid or expired password reset token");
  }

  admin.passwordHash = await hashPassword(newPassword);
  admin.mustChangePassword = false;
  admin.passwordChangedAt = now;
  admin.passwordResetTokenHash = null;
  admin.passwordResetExpiresAt = null;
  admin.failedLoginAttempts = 0;
  admin.lockedUntil = null;
  admin.sessions = [];
  await admin.save();

  return { adminId: admin._id, email: admin.email };
}
