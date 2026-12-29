import mongoose from "mongoose";
import { connectDB, disconnectDB, getDbHealth } from "../src/config/db.js";
import { getEnv, validateEnv } from "../src/config/env.js";

async function checkDatabase() {
  const env = validateEnv({ requireDatabase: true, requireSecrets: false });
  await connectDB();

  const health = await getDbHealth();
  const collections = await mongoose.connection.db.listCollections().toArray();

  console.log("[db:check] Database Name:", env.DB_NAME);
  console.log("[db:check] Health:", health);
  console.log(
    "[db:check] Collections:",
    collections.map((c) => c.name).sort()
  );

  await disconnectDB();
}

checkDatabase().catch(async (err) => {
  console.error("[db:check] Database verification failed:", err.message);
  await disconnectDB();
  process.exit(1);
});
