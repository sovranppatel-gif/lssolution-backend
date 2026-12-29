import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { getEnv, validateEnv } from "../config/env.js";

/**
 * Safeguarded development-only database reset script.
 * Refuses to execute unless:
 *   1) NODE_ENV === "development"
 *   2) ENABLE_DEV_RESET === "true"
 *   3) CLI flag --confirm-dev-reset is explicitly passed
 */
async function devReset() {
  const env = validateEnv({ requireDatabase: true, requireSecrets: false });

  if (env.NODE_ENV !== "development") {
    throw new Error("Blocked: devReset is strictly restricted to NODE_ENV=development");
  }
  if (!env.ENABLE_DEV_RESET) {
    throw new Error("Blocked: set ENABLE_DEV_RESET=true explicitly to allow dev reset");
  }
  if (!process.argv.includes("--confirm-dev-reset")) {
    throw new Error("Blocked: pass --confirm-dev-reset flag to confirm");
  }

  await connectDB();
  await mongoose.connection.db.dropDatabase();
  console.log(`[devReset] Dropped development database "${env.DB_NAME}".`);
  await disconnectDB();
}

devReset().catch(async (err) => {
  console.error("[devReset]", err.message);
  await disconnectDB();
  process.exit(1);
});
