/** Usage: npm run admin:create -- you@example.com "Your Name" */
import mongoose from "mongoose";
import { forgotPasswordSchema, nameSchema } from "@/modules/accounts/schema";
import { createSuperAdmin } from "@/modules/accounts/service";

async function main() {
  const email = forgotPasswordSchema.safeParse({ email: process.argv[2] });
  const name = nameSchema.safeParse(process.argv[3] ?? "Super Admin");
  if (!email.success || !name.success) {
    console.error('Usage: npm run admin:create -- you@example.com "Your Name"');
    process.exitCode = 1;
    return;
  }
  const { existed, password, validHours } = await createSuperAdmin(email.data.email, name.data);
  console.log(existed ? "\nExisting account reset and made super admin." : "\nSuper admin created.");
  console.log(`\n  Email:              ${email.data.email}`);
  console.log(`  Temporary password: ${password}\n`);
  console.log(`Log in within ${validHours} hours. You'll choose your own password first.`);
}

main()
  .catch((error: unknown) => {
    console.error("Failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
