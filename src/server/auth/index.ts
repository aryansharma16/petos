import "server-only";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { InvitationModel } from "@/modules/households/models";
import { getConfig } from "@/server/access/config";
import type { AppRole } from "@/server/access/permissions";
import { connectDb } from "@/server/db/connection";
import { getEnv } from "@/server/env";
import type { UserStatus } from "@/modules/accounts/models";
import { MAX_PASSWORD, MIN_PASSWORD, nameSchema } from "@/modules/accounts/schema";

const DAY = 24 * 60 * 60;

type SessionUser = {
  status: UserStatus;
  mustChangePassword: boolean;
  tempPasswordExpiresAt?: Date | null;
};

/** `input: false` stops people setting these through Better Auth's own endpoints. */
const serverOnly = { input: false, required: true } as const;

async function createAuth() {
  const { connection } = await connectDb();
  const env = getEnv();
  const vercelHosts = [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ].filter((host) => host !== undefined);

  return betterAuth({
    appName: "PetOS",
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL ?? {
      allowedHosts: vercelHosts.length ? vercelHosts : ["localhost:*", "127.0.0.1:*"],
    },
    database: mongodbAdapter(connection.db!, { client: connection.getClient() }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD,
      maxPasswordLength: MAX_PASSWORD,
    },
    user: {
      modelName: "users",
      additionalFields: {
        appRole: { type: "string", defaultValue: "USER" satisfies AppRole, ...serverOnly },
        status: { type: "string", defaultValue: "ACTIVE" satisfies UserStatus, ...serverOnly },
        mustChangePassword: { type: "boolean", defaultValue: false, ...serverOnly },
        tempPasswordExpiresAt: { type: "date", input: false, required: false },
      },
    },
    // Sessions last a fixed 30 days. Without a cookie cache, suspending someone works at once.
    session: { modelName: "sessions", expiresIn: 30 * DAY, disableSessionRefresh: true },
    account: { modelName: "accounts" },
    verification: { modelName: "verifications" },
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "ratelimits",
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60 * 60, max: 10 },
        "/get-session": false,
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, context) => {
            // Only sign-ups from the register page. The setup command creates accounts without a request.
            if (context?.path === "/sign-up/email") await checkRegistrationOpen(String(user.email));
            const name = nameSchema.safeParse(user.name);
            if (!name.success) {
              throw new APIError("BAD_REQUEST", { message: name.error.issues[0].message });
            }
            return { data: { ...user, name: name.data, image: undefined } };
          },
        },
      },
      session: {
        create: {
          // Runs after the password was found correct, so these messages reveal nothing to a guesser.
          before: async (session, context) => {
            // Registration runs in a transaction, and only Better Auth's own adapter can see the new user in it.
            const user = (await context?.context.internalAdapter.findUserById(session.userId)) as
              | SessionUser
              | null
              | undefined;
            if (user?.status !== "ACTIVE") {
              throw new APIError("FORBIDDEN", {
                code: "ACCOUNT_SUSPENDED",
                message: "This account is suspended. Contact the administrator.",
              });
            }
            const expiry = user.tempPasswordExpiresAt;
            if (user.mustChangePassword && expiry && expiry < new Date()) {
              throw new APIError("FORBIDDEN", {
                code: "TEMPORARY_PASSWORD_EXPIRED",
                message: "This temporary password has expired. Ask for a new one.",
              });
            }
          },
        },
      },
    },
  });
}

/** The registration switch in the admin panel. */
async function checkRegistrationOpen(email: string) {
  const { registration } = await getConfig();
  if (registration === "OPEN") return;
  const invited =
    registration === "INVITE_ONLY" &&
    (await InvitationModel.exists({ email: email.toLowerCase(), status: "PENDING", expiresAt: { $gt: new Date() } })
      .setOptions({ acrossHouseholds: true }));
  if (!invited) {
    throw new APIError("FORBIDDEN", {
      code: "REGISTRATION_CLOSED",
      message:
        registration === "INVITE_ONLY"
          ? "New accounts need an invitation. Use the email address your invitation was sent to."
          : "New accounts can't be created right now.",
    });
  }
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (auth ??= createAuth().catch((error: unknown) => {
    auth = undefined; // Let the next request try again.
    throw error;
  }));
}
