import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(backendRoot, ".env"), quiet: true });

const PLACEHOLDER_PATTERNS = [
  "your_mongodb_atlas_connection_string",
  "replace_with_long_random_secret",
  "replace_with_another_long_random_secret",
];

function isPlaceholder(value) {
  if (!value) return true;
  const normalized = String(value).trim().toLowerCase();
  return PLACEHOLDER_PATTERNS.some((p) => normalized.includes(p));
}

function parseList(raw) {
  return String(raw || "")
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const DEFAULT_VERCEL_FRONTEND_PREFIXES = [
  "lssolutions-frontend",
  "ls-solutions-frontend",
  "lssolution-frontend",
];

export function getEnv() {
  const nodeEnv = process.env.NODE_ENV || "development";
  const vercelEnv = (process.env.VERCEL_ENV || "").trim();
  const isVercel = process.env.VERCEL === "1" || Boolean(vercelEnv);
  const isProduction =
    nodeEnv === "production" || vercelEnv === "production";
  const allowedOrigins = parseList(
    process.env.FRONTEND_URL ||
      process.env.ALLOWED_ORIGINS ||
      process.env.FRONTEND_ORIGIN ||
      "http://localhost:3000"
  );

  // Derive project slug prefixes from configured Vercel frontend URLs + approved defaults
  const configuredPrefixes = parseList(process.env.VERCEL_PREVIEW_PREFIXES);
  const derivedPrefixes = allowedOrigins
    .map((origin) => {
      try {
        const host = new URL(origin).hostname.toLowerCase();
        return host.endsWith(".vercel.app")
          ? host.replace(/\.vercel\.app$/, "")
          : "";
      } catch {
        return "";
      }
    })
    .filter(Boolean);
  const vercelPreviewPrefixes = Array.from(
    new Set([
      ...configuredPrefixes,
      ...derivedPrefixes,
      ...DEFAULT_VERCEL_FRONTEND_PREFIXES,
    ])
  );

  return {
    BACKEND_ROOT: backendRoot,
    NODE_ENV: nodeEnv,
    IS_PRODUCTION: isProduction,
    IS_TEST: nodeEnv === "test",
    IS_VERCEL: isVercel,
    VERCEL_ENV: vercelEnv,
    PORT: Number(process.env.PORT) || 5000,
    MONGODB_URI: (
      (nodeEnv === "test" && process.env.MONGODB_TEST_URI) ||
      process.env.MONGODB_URI ||
      ""
    ).trim(),
    MONGODB_TEST_URI: (process.env.MONGODB_TEST_URI || "").trim(),
    DB_NAME:
      (nodeEnv === "test" && process.env.DB_TEST_NAME) ||
      process.env.DB_NAME ||
      "ls_solutions",
    FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:3000",
    ALLOWED_ORIGINS: allowedOrigins,
    VERCEL_PREVIEW_PREFIXES: vercelPreviewPrefixes,
    JWT_ACCESS_SECRET: (process.env.JWT_ACCESS_SECRET || "").trim(),
    JWT_REFRESH_SECRET: (process.env.JWT_REFRESH_SECRET || "").trim(),
    JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    COOKIE_NAME: process.env.COOKIE_NAME || "ls_admin_session",
    REFRESH_COOKIE_NAME: process.env.REFRESH_COOKIE_NAME || "ls_admin_refresh",
    CSRF_COOKIE_NAME: process.env.CSRF_COOKIE_NAME || "ls_csrf_token",
    COOKIE_DOMAIN: (process.env.COOKIE_DOMAIN || "").trim() || undefined,
    COOKIE_SAMESITE: (
      process.env.COOKIE_SAMESITE || (isProduction ? "none" : "lax")
    )
      .trim()
      .toLowerCase(),
    ADMIN_BOOTSTRAP_NAME:
      process.env.ADMIN_BOOTSTRAP_NAME || "Master Administrator",
    ADMIN_BOOTSTRAP_EMAIL: (
      process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@lssolution.com"
    )
      .trim()
      .toLowerCase(),
    ADMIN_BOOTSTRAP_PASSWORD:
      process.env.ADMIN_BOOTSTRAP_PASSWORD || "admin123",
    UPLOAD_DIR: path.resolve(
      backendRoot,
      process.env.UPLOAD_DIR || "src/uploads"
    ),
    MAX_FILE_SIZE: Number(process.env.MAX_FILE_SIZE) || 10485760,
    BLOB_READ_WRITE_TOKEN: (process.env.BLOB_READ_WRITE_TOKEN || "").trim(),
    TRUST_PROXY: process.env.TRUST_PROXY === "true" || isVercel,
    ENABLE_DEV_RESET: process.env.ENABLE_DEV_RESET === "true",
    REVALIDATE_SECRET: (process.env.REVALIDATE_SECRET || "").trim(),
    NEXT_REVALIDATE_URL: (
      process.env.NEXT_REVALIDATE_URL ||
      (allowedOrigins[0] ? `${allowedOrigins[0]}/api/revalidate` : "")
    ).trim(),
  };
}

export function validateEnv(options = { requireDatabase: true, requireSecrets: true }) {
  const current = getEnv();
  const missing = [];

  if (options.requireDatabase) {
    if (!current.MONGODB_URI || isPlaceholder(current.MONGODB_URI)) {
      missing.push("MONGODB_URI");
    }
  }

  if (options.requireSecrets) {
    if (current.IS_PRODUCTION) {
      if (
        !current.JWT_ACCESS_SECRET ||
        isPlaceholder(current.JWT_ACCESS_SECRET) ||
        current.JWT_ACCESS_SECRET.length < 32
      ) {
        missing.push("JWT_ACCESS_SECRET (minimum 32 chars in production)");
      }
      if (
        !current.JWT_REFRESH_SECRET ||
        isPlaceholder(current.JWT_REFRESH_SECRET) ||
        current.JWT_REFRESH_SECRET.length < 32
      ) {
        missing.push("JWT_REFRESH_SECRET (minimum 32 chars in production)");
      }
      if (current.JWT_ACCESS_SECRET === current.JWT_REFRESH_SECRET) {
        missing.push("JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET");
      }
    } else {
      if (!current.JWT_ACCESS_SECRET || isPlaceholder(current.JWT_ACCESS_SECRET)) {
        missing.push("JWT_ACCESS_SECRET");
      }
      if (!current.JWT_REFRESH_SECRET || isPlaceholder(current.JWT_REFRESH_SECRET)) {
        missing.push("JWT_REFRESH_SECRET");
      }
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Invalid or missing environment configuration: ${missing.join(", ")}`
    );
  }

  return current;
}

export const env = getEnv();
