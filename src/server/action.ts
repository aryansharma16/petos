import "server-only";
import { headers } from "next/headers";
import type { z } from "zod";
import { can, type AppPermission } from "./access/permissions";
import { ActionError } from "./action-error";
import { getCurrentUser, type CurrentUser } from "./auth/session";
import { connectDb } from "./db/connection";
import { withinLimit } from "./rate-limit";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

type Limit = { name: string; max: number; windowSeconds: number };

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

/** For logged-in people, optionally with an application permission. */
export function userAction<S extends z.ZodType, T>(options: {
  schema: S;
  permission?: AppPermission;
  limit?: Limit;
  allowTemporaryPassword?: boolean;
  handler: (user: CurrentUser, input: z.output<S>) => Promise<T>;
}) {
  return (input: z.input<S>) =>
    run(async () => {
      const user = await getCurrentUser();
      if (!user) throw new ActionError("Please log in again.");
      if (user.mustChangePassword && !options.allowTemporaryPassword) {
        throw new ActionError("Change your temporary password first.");
      }
      if (options.permission && !can(user, options.permission)) {
        throw new ActionError("You don't have permission to do that.");
      }
      await enforce(options.limit, user.id);
      return options.handler(user, parse(options.schema, input));
    });
}
