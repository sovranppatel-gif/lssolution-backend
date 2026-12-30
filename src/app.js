import crypto from "crypto";
import fs from "fs";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { getEnv, validateEnv } from "./config/env.js";
import { createCorsMiddleware } from "./config/cors.js";
import { connectDB, getDbHealth } from "./config/db.js";
import { csrfProtection } from "./middleware/csrf.middleware.js";
import { apiRateLimiter } from "./middleware/rateLimit.middleware.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import { sanitizeObjectInPlace, sanitizeValue } from "./utils/sanitize.js";
import { sendSuccess } from "./utils/ApiResponse.js";

import authRoutes from "./routes/auth.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import settingsRoutes, { createCompanyRouter } from "./routes/settings.routes.js";
import homepageRoutes from "./routes/homepage.routes.js";
import servicesRoutes from "./routes/services.routes.js";
import expertiseRoutes from "./routes/expertise.routes.js";
import portfolioRoutes from "./routes/portfolio.routes.js";
import teamRoutes from "./routes/team.routes.js";
import clientsRoutes from "./routes/clients.routes.js";
import testimonialsRoutes from "./routes/testimonials.routes.js";
import faqRoutes from "./routes/faq.routes.js";
import blogRoutes from "./routes/blog.routes.js";
import pagesRoutes from "./routes/pages.routes.js";
import mediaRoutes from "./routes/media.routes.js";
import enquiryRoutes from "./routes/enquiry.routes.js";
import navigationRoutes from "./routes/navigation.routes.js";
import seoRoutes from "./routes/seo.routes.js";
import eventsRoutes from "./routes/events.routes.js";
import clinicPackagesRoutes from "./routes/clinicPackages.routes.js";

export function createApp() {
  const app = express();
  const env = getEnv();

  app.disable("x-powered-by");
  if (env.TRUST_PROXY) {
    app.set("trust proxy", 1);
  }

  /* Attach per-request correlation ID */
  app.use((req, res, next) => {
    const requestId = req.get("x-request-id") || crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader("X-Request-Id", requestId);
    next();
  });

  /* Security headers & strict origin allowlist */
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  const corsMiddleware = createCorsMiddleware();
  app.use((_req, res, next) => {
    res.setHeader("Vary", "Origin");
    next();
  });
  app.use(corsMiddleware);
  app.options(/.*/, corsMiddleware);
  app.use(cookieParser());

  /* Body parsing */
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  /* Input sanitization against Mongo operator injection & null bytes */
  app.use((req, _res, next) => {
    sanitizeObjectInPlace(req.query);
    sanitizeObjectInPlace(req.params);
    if (req.body && typeof req.body === "object") {
      req.body = sanitizeValue(req.body);
    }
    next();
  });

  /* Structured request logging (never logs bodies/cookies/secrets) */
  if (env.NODE_ENV !== "test") {
    morgan.token("req-id", (req) => req.requestId || "-");
    app.use(
      morgan(
        ':req-id :method :url :status :res[content-length] - :response-time ms'
      )
    );
  }

  /* Static uploaded media serving (local development / legacy fallback) */
  if (fs.existsSync(env.UPLOAD_DIR)) {
    app.use(
      "/uploads",
      express.static(env.UPLOAD_DIR, {
        dotfiles: "deny",
        index: false,
        maxAge: env.IS_PRODUCTION ? "7d" : 0,
      })
    );
  }

  /* Ensure env & MongoDB Atlas connection on serverless cold starts before DB routes */
  app.use("/api/v1", async (req, _res, next) => {
    if (req.path === "/health") {
      return next();
    }
    try {
      validateEnv({ requireDatabase: true, requireSecrets: true });
      await connectDB();
      return next();
    } catch (err) {
      return next(err);
    }
  });

  /* Health checks & root status */
  const serverHealthHandler = (_req, res) => {
    return sendSuccess(res, {
      message: "LS Solutions CMS backend is healthy",
      data: {
        status: "ok",
        environment: env.VERCEL_ENV || env.NODE_ENV,
        runtime: env.IS_VERCEL ? "vercel-serverless" : "node",
        storage: env.BLOB_READ_WRITE_TOKEN ? "vercel_blob" : "local",
        realtime: env.IS_VERCEL ? "atlas-version-sync" : "sse+atlas-version-sync",
        uptimeSeconds: Math.floor(process.uptime()),
      },
    });
  };

  const databaseHealthHandler = async (_req, res) => {
    const db = await getDbHealth();
    const statusCode = db.ok ? 200 : 503;
    return res.status(statusCode).json({
      success: db.ok,
      message: db.ok ? "Database connection healthy" : "Database connection degraded",
      data: {
        database: db.state,
        latencyMs: db.latencyMs,
        uptimeSeconds: Math.floor(process.uptime()),
      },
      timestamp: new Date().toISOString(),
    });
  };

  app.get("/", serverHealthHandler);
  app.get("/favicon.ico", (_req, res) => res.status(204).end());
  app.get("/favicon.png", (_req, res) => res.status(204).end());
  app.get("/health", serverHealthHandler);
  app.get("/api/v1/health", serverHealthHandler);
  app.get("/api/v1/health/database", databaseHealthHandler);

  /* Real-time SSE content stream & version endpoint (exempt from general API rate limit) */
  app.use("/api/v1/events", eventsRoutes);

  /* Rate limit & CSRF protection across versioned API */
  app.use("/api", apiRateLimiter);
  app.use("/api/v1", csrfProtection);

  /* Versioned API v1 Routes */
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/admin", dashboardRoutes);
  app.use("/api/v1/settings", settingsRoutes);
  app.use("/api/v1/company", createCompanyRouter());
  app.use("/api/v1/homepage", homepageRoutes);
  app.use("/api/v1/services", servicesRoutes);
  app.use("/api/v1/clinic-packages", clinicPackagesRoutes);
  app.use("/api/v1/expertise", expertiseRoutes);
  app.use("/api/v1/portfolio", portfolioRoutes);
  app.use("/api/v1/team", teamRoutes);
  app.use("/api/v1/clients", clientsRoutes);
  app.use("/api/v1/testimonials", testimonialsRoutes);
  app.use("/api/v1/faqs", faqRoutes);
  app.use("/api/v1/blogs", blogRoutes);
  app.use("/api/v1/pages", pagesRoutes);
  app.use("/api/v1/media", mediaRoutes);
  app.use("/api/v1/enquiries", enquiryRoutes);
  app.use("/api/v1/navigation", navigationRoutes);
  app.use("/api/v1/seo", seoRoutes);

  /* JSON 404 & centralized error handler */
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
