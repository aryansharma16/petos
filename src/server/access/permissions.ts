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
