import multer from "multer";
import { ApiError } from "../utils/ApiError.js";
import { getEnv } from "../config/env.js";

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  const { IS_PRODUCTION } = getEnv();

  let statusCode = err?.statusCode || 500;
  let message = err?.message || "Internal server error";
  let errors = Array.isArray(err?.errors) ? err.errors : [];

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      statusCode = 413;
      message = "Uploaded file exceeds maximum allowed size";
    } else {
      statusCode = 400;
      message = err.message || "File upload error";
    }
  } else if (err?.name === "ValidationError") {
    statusCode = 422;
    message = "Validation failed";
    errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (err?.name === "CastError") {
    statusCode = 400;
    message = `Invalid identifier format for ${err.path || "parameter"}`;
  } else if (err?.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || {});
    message =
      duplicateFields.length > 0
        ? `Duplicate value for unique field: ${duplicateFields.join(", ")}`
        : "Duplicate resource conflict";
  } else if (err?.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Malformed JSON request body";
  } else if (
    err?.name === "JsonWebTokenError" ||
    err?.name === "TokenExpiredError"
  ) {
    statusCode = 401;
    message = "Invalid or expired authentication token";
  }

  if (statusCode >= 500 && IS_PRODUCTION) {
    message = "Internal server error";
    errors = [];
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== "test") {
    console.error("[error]", err.message);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    errors,
    timestamp: new Date().toISOString(),
  });
}
