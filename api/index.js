import { createApp } from "../src/app.js";
import { connectDB } from "../src/config/db.js";
import { validateEnv } from "../src/config/env.js";

let appInstance = null;

function getServerlessApp() {
  if (!appInstance) {
    validateEnv({ requireDatabase: true, requireSecrets: true });
    appInstance = createApp();
  }
  return appInstance;
}

/**
 * Vercel Serverless Function entry point wrapping the Express 5 app.
 * Reuses the Express app instance and Mongoose connection across warm invocations.
 */
export default async function handler(req, res) {
  const app = getServerlessApp();
  // Pre-warm database connection outside pure liveness check
  if (!req.url?.startsWith("/health") && req.url !== "/api/v1/health") {
    await connectDB();
  }
  return app(req, res);
}
