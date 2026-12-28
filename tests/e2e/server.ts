/** Runs the built app on a throwaway database, with one super admin for the tests. */
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { ADMIN_EMAIL, ADMIN_PASSWORD, BASE_URL, PORT } from "./config";

async function main() {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  Object.assign(process.env, {
    MONGODB_URI: mongo.getUri(),
    MONGODB_DB: "petos-e2e",
    BETTER_AUTH_SECRET: "test-only-secret-that-is-long-enough",
    BETTER_AUTH_URL: BASE_URL,
  });

  const { changePassword, createSuperAdmin } = await import("@/modules/accounts/service");
  const { createHousehold } = await import("@/modules/households/service");
  const { UserModel } = await import("@/modules/accounts/models");
  const { password } = await createSuperAdmin(ADMIN_EMAIL, "Test Admin");
  const admin = await UserModel.findOne({ email: ADMIN_EMAIL }).orFail().lean();
  await changePassword(String(admin._id), password, ADMIN_PASSWORD);
  await createHousehold(String(admin._id), {
    name: "Admin's home", type: "INDIVIDUAL", timezone: "UTC", currency: "INR", requestId: randomUUID(),
  });

  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    stdio: "inherit",
    env: process.env,
  });
  const stop = async () => {
    app.kill();
    await mongo.stop();
    process.exit();
  };
  process.on("SIGINT", stop).on("SIGTERM", stop);
  app.on("exit", stop);
}

void main();
