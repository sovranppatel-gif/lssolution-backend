import path from "path";
import { fileURLToPath } from "url";
import { AdminUser } from "../models/AdminUser.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { getEnv, validateEnv } from "../config/env.js";
import { hashPassword } from "../services/auth.service.js";

export async function seedMasterAdmin() {
  const env = getEnv();
  const email = env.ADMIN_BOOTSTRAP_EMAIL;
  const password = env.ADMIN_BOOTSTRAP_PASSWORD;
  const name = env.ADMIN_BOOTSTRAP_NAME;

  if (!email || !password) {
    throw new Error(
      "ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD must be configured"
    );
  }

  const existing = await AdminUser.findOne({ email }).lean();
  if (existing) {
    return { created: false, admin: existing };
  }

  const passwordHash = await hashPassword(password);
  const created = await AdminUser.create({
    name,
    email,
    passwordHash,
    role: "master_admin",
    status: "active",
    mustChangePassword: true,
  });

  return { created: true, admin: created.toJSON() };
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
      const result = await seedMasterAdmin();
      console.log(
        result.created
          ? `[seed:admin] Created initial master_admin (${result.admin.email}).`
          : `[seed:admin] Admin (${result.admin.email}) already exists. Skipping without modifying credentials.`
      );
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error("[seed:admin] Failed:", err.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}
