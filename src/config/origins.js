/**
 * Shared origin allowlist validator for CORS and CSRF Origin/Referer checks.
 * Uses explicit origin allowlists and strict project-scoped preview matching
 * (never arbitrary *.vercel.app wildcards with credentials).
 */

const LOCAL_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function normalizeOrigin(rawOrigin) {
  if (!rawOrigin || typeof rawOrigin !== "string") return "";
  try {
    const parsed = new URL(rawOrigin.trim());
    return `${parsed.protocol}//${parsed.host}`.replace(/\/+$/, "").toLowerCase();
  } catch {
    return String(rawOrigin).trim().replace(/\/+$/, "").toLowerCase();
  }
}

export function isApprovedVercelPreviewOrigin(origin, env) {
  const normalized = normalizeOrigin(origin);
  if (!normalized || !normalized.startsWith("https://")) return false;

  let hostname = "";
  try {
    hostname = new URL(normalized).hostname.toLowerCase();
  } catch {
    return false;
  }

  if (!hostname.endsWith(".vercel.app")) return false;

  const prefixes = Array.isArray(env.VERCEL_PREVIEW_PREFIXES)
    ? env.VERCEL_PREVIEW_PREFIXES
    : [];

  return prefixes.some((rawPrefix) => {
    const prefix = String(rawPrefix || "").trim().toLowerCase();
    if (!prefix) return false;
    return (
      hostname === `${prefix}.vercel.app` ||
      hostname.startsWith(`${prefix}-`)
    );
  });
}

export function isOriginAllowed(origin, env) {
  if (!origin) return true;

  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  const allowlist = (env.ALLOWED_ORIGINS || []).map((item) =>
    normalizeOrigin(item)
  );
  if (allowlist.includes(normalized)) {
    return true;
  }

  // Allow localhost / 127.0.0.1 in non-production local development
  if (!env.IS_PRODUCTION && LOCAL_ORIGIN_REGEX.test(normalized)) {
    return true;
  }

  // Allow explicitly configured project-scoped Vercel frontend preview/prod slugs
  if (isApprovedVercelPreviewOrigin(normalized, env)) {
    return true;
  }

  return false;
}
