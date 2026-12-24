import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { objectIdSchema } from "@/lib/object-id";
import { HouseholdMemberModel, HouseholdModel } from "@/modules/households/models";
import type { Currency, HouseholdType } from "@/modules/households/schema";
import { requireUser, type CurrentUser } from "@/server/auth/session";
import type { HouseholdRole } from "./permissions";

export type HouseholdContext = {
  user: CurrentUser;
  role: HouseholdRole;
  household: { id: string; name: string; type: HouseholdType; timezone: string; currency: Currency };
};

/** Matches memberships that haven't ended. */
export const stillActive = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });

/** Null when the household doesn't exist or the person isn't in it; callers can't tell which. */
export async function findHousehold(user: CurrentUser, householdId: string): Promise<HouseholdContext | null> {
  if (!objectIdSchema.safeParse(householdId).success) return null;
  const [member, household] = await Promise.all([
    HouseholdMemberModel.findOne({ householdId, userId: user.id, ...stillActive() }).lean(),
    HouseholdModel.findById(householdId).lean(),
  ]);
  if (!member || !household) return null;
  const { name, type, timezone, currency } = household;
  return { user, role: member.role, household: { id: householdId, name, type, timezone, currency: currency as Currency } };
}

/** For every page under /h/[householdId]. People outside the household see "not found". */
export const requireHousehold = cache(async (householdId: string): Promise<HouseholdContext> => {
  const context = await findHousehold(await requireUser(), householdId);
  if (!context) notFound();
  return context;
});
