import path from "path";
import { fileURLToPath } from "url";
import { connectDB, disconnectDB } from "../config/db.js";
import { validateEnv } from "../config/env.js";
import { seedMasterAdmin } from "./seedAdmin.js";
import { seedWebsiteContent } from "./seedWebsite.js";

export async function runSeedAll() {
  const adminResult = await seedMasterAdmin();
  const websiteResult = await seedWebsiteContent();
  return { adminResult, websiteResult };
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)).toLowerCase() ===
    path.resolve(process.argv[1]).toLowerCase();

if (isDirectExecution) {
  (async () => {
    try {
      validateEnv({ requireDatabase: true, requireSecrets: false });
      await connectDB();
      const { adminResult, websiteResult } = await runSeedAll();
      console.log(
        "[seed] Admin:",
        adminResult.created ? `created ${adminResult.admin.email}` : `already exists (${adminResult.admin.email})`
      );
      console.log("[seed] Website records inserted:", websiteResult);
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error("[seed] Failed:", err.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}
