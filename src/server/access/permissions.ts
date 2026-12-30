/**
 * Every permission and its default holders. The admin panel can change the defaults for some
 * roles; those changes are stored as overrides (see `RoleOverrides`) and never replace this list.
 * Pure code without database access, so pages, services, scripts and tests can all use it.
 */

export const APP_ROLES = ["SUPER_ADMIN", "ADMIN", "DEVELOPER", "USER"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const APP_ROLE_INFO: Record<AppRole, { label: string; hint: string }> = {
  SUPER_ADMIN: { label: "Super admin", hint: "Everything, including roles and permissions" },
  ADMIN: { label: "Admin", hint: "Runs the platform within the permissions given below" },
  DEVELOPER: { label: "Developer", hint: "Sees modules that are still being built" },
  USER: { label: "User", hint: "Uses the app; no access to the admin panel" },
};

export const APP_PERMISSIONS = {
  "users.view": "See accounts",
  "users.suspend": "Suspend and restore accounts",
  "users.issueTemporaryPassword": "Issue temporary passwords",
  "households.view": "See households, their members and counts",
  "households.suspend": "Suspend and restore households",
  "modules.manage": "Change module states",
  "flags.manage": "Change feature flags",
  "themes.manage": "Publish themes",
  "settings.manage": "Change platform settings such as registration",
  "audit.view": "Read the audit log",
} as const;
export type AppPermission = keyof typeof APP_PERMISSIONS;
export const APP_PERMISSION_KEYS = Object.keys(APP_PERMISSIONS) as AppPermission[];

/**
 * SUPER_ADMIN isn't listed: it always has every permission, and is the only role that can change
 * roles and permissions. USER can't be given admin permissions at all.
 */
export const EDITABLE_APP_ROLES = ["ADMIN", "DEVELOPER"] as const;
type EditableAppRole = (typeof EDITABLE_APP_ROLES)[number];

const APP_DEFAULTS: Record<EditableAppRole, readonly AppPermission[]> = {
  ADMIN: ["users.view", "users.suspend", "households.view", "households.suspend", "audit.view"],
  DEVELOPER: [],
};

/** Roles inside one household. They are separate from the application roles above, and neither implies the other. */
export const HOUSEHOLD_ROLES = ["OWNER", "FAMILY_ADMIN", "MEMBER", "CAREGIVER", "VIEWER"] as const;
export type HouseholdRole = (typeof HOUSEHOLD_ROLES)[number];

export const HOUSEHOLD_PERMISSIONS = {
  "household.update": "Change the household's name, timezone and currency",
  "members.manage": "Invite, change and remove members",
  "pets.edit": "Add and edit pets and groups, archive and restore them; insurance, travel papers and the lost pet QR code",
  "pets.delete": "Delete pets and groups",
  "health.edit": "Add and change health records, vaccinations, vet visits, medications, weights and the vet directory",
  "care.log": "Log daily care: medication given, meals, activities, finished reminders",
  "reminders.edit": "Add, change and delete reminders",
  "nutrition.edit": "Manage the food inventory and feeding plans",
  "expenses.manage": "See and record expenses, including vet costs",
  "household.transfer": "Hand over ownership",
  "household.delete": "Delete the household",
} as const;
export type HouseholdPermission = keyof typeof HOUSEHOLD_PERMISSIONS;

/** Only the owner ever has these, whatever the admin panel says. */
export const OWNER_ONLY: readonly HouseholdPermission[] = ["household.transfer", "household.delete"];
export const EDITABLE_HOUSEHOLD_PERMISSIONS = (Object.keys(HOUSEHOLD_PERMISSIONS) as HouseholdPermission[]).filter(
  (permission) => !OWNER_ONLY.includes(permission),
);
/** The owner always has everything, so its row can't be changed. */
export const EDITABLE_HOUSEHOLD_ROLES = HOUSEHOLD_ROLES.filter((role) => role !== "OWNER");

const HOUSEHOLD_DEFAULTS: Record<HouseholdRole, readonly HouseholdPermission[]> = {
  OWNER: Object.keys(HOUSEHOLD_PERMISSIONS) as HouseholdPermission[],
  FAMILY_ADMIN: [
    "household.update", "members.manage", "pets.edit", "pets.delete",
    "health.edit", "care.log", "reminders.edit", "expenses.manage", "nutrition.edit",
  ],
  MEMBER: ["pets.edit", "health.edit", "care.log", "reminders.edit", "expenses.manage", "nutrition.edit"],
  CAREGIVER: ["care.log"],
  VIEWER: [],
};

/** Only these roles can be limited to chosen pets and groups. Everyone else always sees them all. */
export const PET_SCOPED_ROLES: readonly HouseholdRole[] = ["CAREGIVER", "VIEWER"];

/** Changes made in the admin panel, keyed like "app:ADMIN" or "household:MEMBER". */
export type RoleOverrides = Record<string, { grant: string[]; revoke: string[] } | undefined>;

function apply<P extends string>(defaults: readonly P[], editable: readonly P[], override: RoleOverrides[string]) {
  const granted = new Set<P>(defaults);
  for (const permission of override?.grant ?? []) if (editable.includes(permission as P)) granted.add(permission as P);
  for (const permission of override?.revoke ?? []) if (editable.includes(permission as P)) granted.delete(permission as P);
  return [...granted];
}

export function appPermissionsOf(role: AppRole, overrides: RoleOverrides = {}): AppPermission[] {
  if (role === "SUPER_ADMIN") return [...APP_PERMISSION_KEYS];
  if (role === "USER") return [];
  return apply(APP_DEFAULTS[role], APP_PERMISSION_KEYS, overrides[`app:${role}`]);
}

export function householdPermissionsOf(role: HouseholdRole, overrides: RoleOverrides = {}): HouseholdPermission[] {
  if (role === "OWNER") return [...HOUSEHOLD_DEFAULTS.OWNER];
  return apply(HOUSEHOLD_DEFAULTS[role], EDITABLE_HOUSEHOLD_PERMISSIONS, overrides[`household:${role}`]);
}

export function defaultAppPermissions(role: EditableAppRole) {
  return APP_DEFAULTS[role];
}

export function defaultHouseholdPermissions(role: HouseholdRole) {
  return HOUSEHOLD_DEFAULTS[role];
}

/** `permissions` are worked out once per request when the session is read. */
export function can(user: { appRole: AppRole; permissions: readonly AppPermission[] }, permission: AppPermission) {
  return user.appRole === "SUPER_ADMIN" || user.permissions.includes(permission);
}

/** Whether someone can open the admin panel at all. */
export function isStaff(user: { appRole: AppRole; permissions: readonly AppPermission[] }) {
  return user.appRole === "SUPER_ADMIN" || user.permissions.length > 0;
}

/** Only these see DEV_ONLY modules and every BETA module. */
export function seesUnreleased(user: { appRole: AppRole }) {
  return user.appRole === "SUPER_ADMIN" || user.appRole === "DEVELOPER";
}
