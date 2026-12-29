
import dns from "node:dns";
import mongoose from "mongoose";
import { getEnv, validateEnv } from "./env.js";

// Resolve MongoDB Atlas SRV records reliably on local hosts where default
// DNS returns querySrv ECONNREFUSED, while using platform DNS in serverless runtimes.
if (process.env.VERCEL !== "1") {
  try {
    dns.setServers(["8.8.8.8", "8.8.4.4"]);
  } catch {
    // Ignore if runtime disallows overriding DNS resolvers
  }
}

let listenersAttached = false;

function attachConnectionListeners() {
  if (listenersAttached) return;

  listenersAttached = true;

  mongoose.connection.on("connected", () => {
    if (process.env.NODE_ENV !== "test") {
      console.log("[db] MongoDB connected successfully.");
    }
  });

  mongoose.connection.on("reconnected", () => {
    if (process.env.NODE_ENV !== "test") {
      console.log("[db] MongoDB connection re-established.");
    }
  });

  mongoose.connection.on("disconnected", () => {
    if (process.env.NODE_ENV !== "test") {
      console.warn("[db] MongoDB disconnected.");
    }
  });

  mongoose.connection.on("error", (err) => {
    console.error("[db] MongoDB connection error:", err.message);
  });
}

export async function connectDB(uriOverride, dbNameOverride) {
  const current = getEnv();

  const uri = (uriOverride || current.MONGODB_URI || "").trim();
  const dbName = (
    dbNameOverride ||
    current.DB_NAME ||
    "ls_solutions"
  ).trim();

  if (!uriOverride) {
    validateEnv({
      requireDatabase: true,
      requireSecrets: false,
    });
  }

  if (!uri) {
    throw new Error("Database connection URI is required.");
  }

  // Avoid creating duplicate connections.
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Wait for an ongoing connection attempt.
  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return mongoose.connection;
  }

  attachConnectionListeners();

  try {
    await mongoose.connect(uri, {
      dbName,

      maxPoolSize: current.IS_VERCEL ? 10 : 20,
      minPoolSize: current.IS_VERCEL ? 0 : 2,
      ...(current.IS_VERCEL ? { maxIdleTimeMS: 30000 } : {}),

      serverSelectionTimeoutMS: 12000,
      socketTimeoutMS: 45000,

      autoIndex: !current.IS_PRODUCTION,

      // Retry transient connection failures.
      retryWrites: true,
    });

    console.log(`[db] Connected to database: ${dbName}`);

    return mongoose.connection;
  } catch (error) {
    console.error(
      "[db] MongoDB connection failed:",
      error.message
    );

    throw error;
  }
}

export async function disconnectDB() {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } catch (error) {
    console.error(
      "[db] Error while disconnecting MongoDB:",
      error.message
    );

    throw error;
  }
}

export async function getDbHealth() {
  const stateMap = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  const readyState = mongoose.connection.readyState;
  const state = stateMap[readyState] || "unknown";

  if (readyState !== 1 || !mongoose.connection.db) {
    return {
      ok: false,
      state,
      latencyMs: null,
    };
  }

  const startedAt = Date.now();

  try {
    await mongoose.connection.db.admin().ping();

    return {
      ok: true,
      state: "connected",
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      ok: false,
      state: "unreachable",
      latencyMs: Date.now() - startedAt,
      error: error.message,
    };
  }
}
