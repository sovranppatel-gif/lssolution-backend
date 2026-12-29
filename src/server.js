import { createApp } from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { validateEnv } from "./config/env.js";

let server;

async function startServer() {
  const env = validateEnv({ requireDatabase: true, requireSecrets: true });
  await connectDB();

  const app = createApp();
  server = app.listen(env.PORT, () => {
    console.log(
      `[server] LS Solutions CMS Backend running in ${env.NODE_ENV} mode on port ${env.PORT}`
    );
  });
}

async function shutdown(signal) {
  console.log(`[server] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (err) => {
  console.error("[server] Unhandled promise rejection:", err?.message || err);
  shutdown("unhandledRejection");
});

process.on("uncaughtException", (err) => {
  console.error("[server] Uncaught exception:", err?.message || err);
  shutdown("uncaughtException");
});

startServer().catch((err) => {
  console.error("[server] Startup failed:", err.message);
  process.exit(1);
});
