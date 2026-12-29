import cors from "cors";
import { getEnv } from "./env.js";
import { ApiError } from "../utils/ApiError.js";

export function createCorsMiddleware() {
  const { ALLOWED_ORIGINS, IS_PRODUCTION } = getEnv();

  return cors({
    origin(origin, callback) {
      // Allow non-browser server-to-server / curl requests without an Origin header
      if (!origin) {
        return callback(null, true);
      }

      const normalized = origin.replace(/\/+$/, "");
      if (ALLOWED_ORIGINS.includes(normalized)) {
        return callback(null, true);
      }

      if (!IS_PRODUCTION && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
        return callback(null, true);
      }

      return callback(new ApiError(403, "Origin not allowed by CORS policy"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "X-Requested-With",
      "Cache-Control",
      "Pragma",
    ],
    exposedHeaders: ["X-Request-Id"],
    maxAge: 86400,
  });
}
