import "server-only";
import { headers } from "next/headers";
import type { z } from "zod";
import { findHousehold, hasPermission, moduleAccessIn, type HouseholdContext } from "./access/household";
import type { ModuleKey } from "./access/modules";
import { can, type AppPermission, type HouseholdPermission } from "./access/permissions";
import { ActionError } from "./action-error";
import { getCurrentUser, type CurrentUser } from "./auth/session";
import { connectDb } from "./db/connection";
import { withinLimit } from "./rate-limit";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

type Limit = { name: string; max: number; windowSeconds: number };

export const MAINTENANCE_MESSAGE = "This part of PetOS is under maintenance, so changes can't be saved right now.";

async function run<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await connectDb();
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, error: error.message };
    console.error("Action failed:", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ActionError(result.error.issues[0].message);
  return result.data;
}

async function enforce(limit: Limit | undefined, who: string) {
  if (limit && !(await withinLimit(`${limit.name}:${who}`, limit.max, limit.windowSeconds))) {
    throw new ActionError("Too many attempts. Please try again later.");
  }
}

/** For visitors who aren't logged in. A limit is required because anyone can call it. */
export function publicAction<S extends z.ZodType, T>(options: {
  schema: S;
  limit: Limit;
  handler: (input: z.output<S>) => Promise<T>;
}) {
  return (input: z.input<S>) =>
    run(async () => {
      const ip = (await headers()).get("x-forwarded-for") ?? "unknown";
      await enforce(options.limit, ip);
      return options.handler(parse(options.schema, input));
    });
}

async function loggedInUser(allowTemporaryPassword = false) {
  const user = await getCurrentUser();
  if (!user) throw new ActionError("Please log in again.");
  if (user.mustChangePassword && !allowTemporaryPassword) {
    throw new ActionError("Change your temporary password first.");
  }
  return user;
}

/** For logged-in people, optionally with an application permission. */
export function userAction<S extends z.ZodType, T>(options: {
  schema: S;
  /** An application permission, or SUPER_ADMIN for what only a super admin may ever do. */
  permission?: AppPermission | "SUPER_ADMIN";
  limit?: Limit;
  allowTemporaryPassword?: boolean;
  handler: (user: CurrentUser, input: z.output<S>) => Promise<T>;
}) {
  return (input: z.input<S>) =>
    run(async () => {
      const user = await loggedInUser(options.allowTemporaryPassword);
      const { permission } = options;
      const allowed =
        !permission || (permission === "SUPER_ADMIN" ? user.appRole === "SUPER_ADMIN" : can(user, permission));
      if (!allowed) {
        throw new ActionError("You don't have permission to do that.");
      }
      await enforce(options.limit, user.id);
      return options.handler(user, parse(options.schema, input));
    });
}

/** Refuses when a module is off or under maintenance for this person. For actions that also touch a second module. */
export function requireModule(context: HouseholdContext, module: ModuleKey) {
  const access = moduleAccessIn(context, module);
  if (access === "hidden") throw new ActionError("This part of PetOS isn't available.");
  if (access === "maintenance") throw new ActionError(MAINTENANCE_MESSAGE);
}

/**
 * For everything inside a household. Membership and role are read from the database every time,
 * so the household id sent by the browser is only a claim. `permission: null` means any member.
 * `module: null` is only for the household itself (members, settings), which can't be turned off.
 */
export function householdAction<S extends z.ZodType, T>(options: {
  module: ModuleKey | null;
  schema: S;
  permission: HouseholdPermission | null;
  limit?: Limit;
  handler: (context: HouseholdContext, input: z.output<S>) => Promise<T>;
}) {
  return (householdId: string, input: z.input<S>) =>
    run(async () => {
      const user = await loggedInUser();
      const context = await findHousehold(user, householdId);
      if (!context) throw new ActionError("You no longer have access to this household.");
      if (options.module) requireModule(context, options.module);
      if (options.permission && !hasPermission(context, options.permission)) {
        throw new ActionError("You don't have permission to do that.");
      }
      await enforce(options.limit, user.id);
      return options.handler(context, parse(options.schema, input));
    });
}
