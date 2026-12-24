export const APP_ROLES = ["SUPER_ADMIN", "ADMIN", "DEVELOPER", "USER"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export type AppPermission = "users.issueTemporaryPassword";

/** SUPER_ADMIN isn't listed because it always has every permission. */
const ROLE_PERMISSIONS: Record<Exclude<AppRole, "SUPER_ADMIN">, readonly AppPermission[]> = {
  ADMIN: [],
  DEVELOPER: [],
  USER: [],
};

export function can(user: { appRole: AppRole }, permission: AppPermission) {
  return user.appRole === "SUPER_ADMIN" || ROLE_PERMISSIONS[user.appRole].includes(permission);
}

/** Roles inside one household. They are separate from the application roles above, and neither implies the other. */
export const HOUSEHOLD_ROLES = ["OWNER", "FAMILY_ADMIN", "MEMBER", "CAREGIVER", "VIEWER"] as const;
export type HouseholdRole = (typeof HOUSEHOLD_ROLES)[number];

export type HouseholdPermission = "household.update" | "household.transfer" | "members.manage";

const HOUSEHOLD_ROLE_PERMISSIONS: Record<HouseholdRole, readonly HouseholdPermission[]> = {
  OWNER: ["household.update", "household.transfer", "members.manage"],
  FAMILY_ADMIN: ["household.update", "members.manage"],
  MEMBER: [],
  CAREGIVER: [],
  VIEWER: [],
};

export function roleCan(role: HouseholdRole, permission: HouseholdPermission) {
  return HOUSEHOLD_ROLE_PERMISSIONS[role].includes(permission);
}
