import "server-only";
import { objectIdSchema } from "@/lib/object-id";
import { HouseholdMemberModel, HouseholdModel } from "@/modules/households/models";
import type { Currency, HouseholdType } from "@/modules/households/schema";
import type { CurrentUser } from "@/server/auth/session";
import { getConfig } from "./config";
import type { FlagKey, ModuleKey } from "./modules";
import { householdPermissionsOf, PET_SCOPED_ROLES, type HouseholdPermission, type HouseholdRole } from "./permissions";
import { flagOn, moduleAccess, type PlatformConfig } from "./resolve";

export type HouseholdContext = {
  user: CurrentUser;
  role: HouseholdRole;
  /** What this person may do here: their role plus the admin panel's changes. */
  permissions: HouseholdPermission[];
  household: { id: string; name: string; type: HouseholdType; timezone: string; currency: Currency };
  /** Which pets and groups this person sees. Use the filters in src/modules/pets/scope.ts. */
  petScope: PetScope;
  config: PlatformConfig;
};

export type PetScope = { all: true } | { all: false; petIds: string[]; groupIds: string[] };

/** Only caregivers and viewers can be limited; a missing choice means everything. */
export function petScopeOf(member: {
  role: HouseholdRole;
  petScope?: "ALL" | "SELECTED" | null;
  petIds?: readonly unknown[] | null;
  groupIds?: readonly unknown[] | null;
}): PetScope {
  if (!PET_SCOPED_ROLES.includes(member.role) || member.petScope !== "SELECTED") return { all: true };
  return { all: false, petIds: (member.petIds ?? []).map(String), groupIds: (member.groupIds ?? []).map(String) };
}

/** Matches memberships that haven't ended. */
export const stillActive = () => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] });

/** Matches households that aren't suspended. Older documents have no status. */
export const notSuspended = () => ({ status: { $ne: "SUSPENDED" as const } });

/**
 * Null when the household doesn't exist, is suspended, or the person isn't in it; callers can't
 * tell which.
 */
export async function findHousehold(user: CurrentUser, householdId: string): Promise<HouseholdContext | null> {
  if (!objectIdSchema.safeParse(householdId).success) return null;
  const [member, household, config] = await Promise.all([
    HouseholdMemberModel.findOne({ householdId, userId: user.id, ...stillActive() }).lean(),
    HouseholdModel.findOne({ _id: householdId, ...notSuspended() }).lean(),
    getConfig(),
  ]);
  if (!member || !household) return null;
  const { name, type, timezone, currency } = household;
  return {
    user,
    role: member.role,
    permissions: householdPermissionsOf(member.role, config.roles),
    household: { id: householdId, name, type, timezone, currency: currency as Currency },
    petScope: petScopeOf(member),
    config,
  };
}

export function hasPermission(context: Pick<HouseholdContext, "permissions">, permission: HouseholdPermission) {
  return context.permissions.includes(permission);
}

export function moduleAccessIn(context: HouseholdContext, key: ModuleKey) {
  return moduleAccess(context.config, key, { user: context.user, householdId: context.household.id });
}

export function flagOnIn(context: HouseholdContext, key: FlagKey) {
  return flagOn(context.config, key, { user: context.user, householdId: context.household.id });
}
