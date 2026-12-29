import cors from "cors";
import { getEnv } from "./env.js";
import { isOriginAllowed } from "./origins.js";
import { ApiError } from "../utils/ApiError.js";

export function createCorsMiddleware() {
  return cors({
    origin(origin, callback) {
      const env = getEnv();
      if (isOriginAllowed(origin, env)) {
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
    optionsSuccessStatus: 204,
  });
}
