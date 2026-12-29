import crypto from "crypto";
import { getEnv } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const CSRF_EXEMPT_PATHS = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/forgot-password",
  "/api/v1/auth/reset-password",
  "/api/v1/enquiries",
]);

function constantTimeEquals(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Origin validation + Double-Submit Cookie CSRF protection
 * for cookie-authenticated state-changing requests.
 */
export function csrfProtection(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const { ALLOWED_ORIGINS, IS_PRODUCTION, COOKIE_NAME, REFRESH_COOKIE_NAME, CSRF_COOKIE_NAME } =
    getEnv();

  // Validate Origin (or Referer fallback) when provided by browser clients
  const originHeader = req.get("origin");
  let derivedOrigin = originHeader;
  if (!derivedOrigin) {
    const referer = req.get("referer");
    if (referer) {
      try {
        derivedOrigin = new URL(referer).origin;
      } catch {
        return next(new ApiError(403, "Invalid request referer"));
      }
    }
  }

  if (derivedOrigin) {
    const normalized = derivedOrigin.replace(/\/+$/, "");
    const allowed =
      ALLOWED_ORIGINS.includes(normalized) ||
      (!IS_PRODUCTION &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized));

    if (!allowed) {
      return next(new ApiError(403, "Invalid request origin"));
    }
  }

  // Exempt public endpoints that intentionally create/reset credentials or submit public enquiries
  const fullPath = req.originalUrl.split("?")[0];
  if (CSRF_EXEMPT_PATHS.has(fullPath) && !req.cookies?.[COOKIE_NAME]) {
    return next();
  }

  // Only enforce double-submit CSRF token when cookie-based auth session is active
  const hasSessionCookie = Boolean(
    req.cookies?.[COOKIE_NAME] || req.cookies?.[REFRESH_COOKIE_NAME]
  );

  if (!hasSessionCookie) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get("x-csrf-token");

  if (!cookieToken || !headerToken || !constantTimeEquals(cookieToken, headerToken)) {
    return next(new ApiError(403, "Invalid or missing CSRF token"));
  }

  return next();
}
