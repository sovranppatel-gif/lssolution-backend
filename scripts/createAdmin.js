import { connectDB, disconnectDB } from "../src/config/db.js";
import { validateEnv } from "../src/config/env.js";
import { ADMIN_ROLES, AdminUser } from "../src/models/AdminUser.js";
import { hashPassword } from "../src/services/auth.service.js";

function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const nextVal = argv[i + 1];
      if (nextVal && !nextVal.startsWith("--")) {
        parsed[key] = nextVal;
        i += 1;
      } else {
        parsed[key] = true;
      }
    }
  }
  return parsed;
}

async function createAdminCli() {
  validateEnv({ requireDatabase: true, requireSecrets: false });
  const args = parseArgs(process.argv.slice(2));

  const name = String(args.name || "").trim();
  const email = String(args.email || "").trim().toLowerCase();
  const password = String(args.password || "");
  const role = String(args.role || "admin").trim();

  if (!name || !email || !password) {
    console.error(
      "Usage: npm run admin:create -- --name \"Full Name\" --email user@lssolution.com --password \"StrongPass123\" --role admin"
    );
    process.exit(1);
  }

  if (!ADMIN_ROLES.includes(role)) {
    throw new Error(`Invalid role "${role}". Allowed roles: ${ADMIN_ROLES.join(", ")}`);
  }

  await connectDB();

  const existing = await AdminUser.exists({ email });
  if (existing) {
    console.log(`[admin:create] Admin with email ${email} already exists.`);
    await disconnectDB();
    process.exit(0);
  }

  const passwordHash = await hashPassword(password);
  const created = await AdminUser.create({
    name,
    email,
    passwordHash,
    role,
    status: "active",
    mustChangePassword: true,
  });

  console.log(`[admin:create] Created admin ${created.email} with role ${created.role}.`);
  await disconnectDB();
}

createAdminCli().catch(async (err) => {
  console.error("[admin:create] Failed:", err.message);
  await disconnectDB();
  process.exit(1);
});
