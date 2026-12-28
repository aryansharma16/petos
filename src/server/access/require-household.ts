import "server-only";
import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { requireUser } from "@/server/auth/session";
import { findHousehold, moduleAccessIn, type HouseholdContext } from "./household";
import type { ModuleKey } from "./modules";

/** Loaded once per request, however many checks a page makes. */
const loadHousehold = cache(async (householdId: string): Promise<HouseholdContext> => {
  const context = await findHousehold(await requireUser(), householdId);
  if (!context) notFound();
  return context;
});

/**
 * For every page under /h/[householdId]. People outside the household see "not found", and so
 * does everyone when `module` is turned off for them. A module under maintenance sends people to
 * the maintenance page. Separate from household.ts because scripts load that file, and
 * next/navigation only works in Next.js.
 */
export async function requireHousehold(householdId: string, module: ModuleKey | null = null): Promise<HouseholdContext> {
  const context = await loadHousehold(householdId);
  if (module) {
    const access = moduleAccessIn(context, module);
    if (access === "hidden") notFound();
    if (access === "maintenance") redirect(`/h/${householdId}/maintenance?module=${module}` as Route);
  }
  return context;
}
