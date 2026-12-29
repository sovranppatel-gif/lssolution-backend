import rateLimit from "express-rate-limit";

function rateLimitHandler(_req, res, _next, options) {
  return res.status(429).json({
    success: false,
    message: options.message || "Too many requests, please try again later.",
    errors: [],
    timestamp: new Date().toISOString(),
  });
}

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 40 : 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many authentication attempts. Please try again after 15 minutes.",
  handler: rateLimitHandler,
});

export const publicEnquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 40 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many enquiry submissions. Please wait a few minutes before retrying.",
  handler: rateLimitHandler,
});

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 1000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: "API rate limit exceeded. Please slow down.",
  handler: rateLimitHandler,
});
