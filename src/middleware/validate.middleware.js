import { ApiError } from "../utils/ApiError.js";
import { sanitizeValue } from "../utils/sanitize.js";

/**
 * Validates request parts (body, query, params) using Zod schemas.
 * Stores sanitized validated values on req.validated so Express 5 getter properties stay safe.
 */
export function validateRequest(schemas = {}) {
  return (req, _res, next) => {
    try {
      req.validated = req.validated || {};

      if (schemas.params) {
        const parsed = schemas.params.safeParse(sanitizeValue(req.params));
        if (!parsed.success) {
          return next(formatZodError(parsed.error, "Invalid route parameters"));
        }
        req.validated.params = parsed.data;
      }

      if (schemas.query) {
        const parsed = schemas.query.safeParse(sanitizeValue(req.query));
        if (!parsed.success) {
          return next(formatZodError(parsed.error, "Invalid query parameters"));
        }
        req.validated.query = parsed.data;
      }

      if (schemas.body) {
        const parsed = schemas.body.safeParse(sanitizeValue(req.body));
        if (!parsed.success) {
          return next(formatZodError(parsed.error, "Validation failed"));
        }
        req.validated.body = parsed.data;
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function formatZodError(zodError, message) {
  const formatted = zodError.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
  return new ApiError(422, message, formatted);
}
