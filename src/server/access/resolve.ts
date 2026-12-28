import {
  FLAGS,
  MODULE_KEYS,
  MODULES,
  type FlagKey,
  type ModuleKey,
  type ModuleState,
  type RegistrationMode,
} from "./modules";
import { seesUnreleased, type AppRole, type RoleOverrides } from "./permissions";

/**
 * The one place that decides whether a module or flag is open to someone. Navigation, pages,
 * actions and API routes all ask here. Pure functions over the loaded settings, so they are
 * easy to test; `config.ts` loads the settings.
 */

/** Who a BETA module or a flag is for. */
export type Audience = { appRoles: AppRole[]; userIds: string[]; householdIds: string[] };

export type ModuleSetting = { state: ModuleState; previousState: ModuleState | null; beta: Audience };
export type FlagSetting = {
  defaultOn: boolean;
  allow: Audience;
  block: { userIds: string[]; householdIds: string[] };
};

export type PlatformConfig = {
  modules: Partial<Record<ModuleKey, ModuleSetting>>;
  flags: Partial<Record<FlagKey, FlagSetting>>;
  roles: RoleOverrides;
  registration: RegistrationMode;
};

export const EMPTY_AUDIENCE: Audience = { appRoles: [], userIds: [], householdIds: [] };

export const DEFAULT_CONFIG: PlatformConfig = { modules: {}, flags: {}, roles: {}, registration: "OPEN" };

export type Subject = { user: { id: string; appRole: AppRole }; householdId?: string | null };

/** `maintenance` means: show the maintenance page, refuse saves. `hidden` means: the page doesn't exist. */
export type ModuleAccess = "open" | "maintenance" | "hidden";

const RANK: Record<ModuleAccess, number> = { open: 0, maintenance: 1, hidden: 2 };

export function moduleState(config: PlatformConfig, key: ModuleKey): ModuleState {
  return config.modules[key]?.state ?? MODULES[key].defaultState;
}

function inAudience(audience: Audience, { user, householdId }: Subject) {
  return (
    audience.userIds.includes(user.id) ||
    (householdId != null && audience.householdIds.includes(householdId)) ||
    audience.appRoles.includes(user.appRole)
  );
}

function ownAccess(config: PlatformConfig, key: ModuleKey, subject: Subject): ModuleAccess {
  const { user } = subject;
  switch (moduleState(config, key)) {
    case "INACTIVE":
      return "hidden";
    case "MAINTENANCE":
      return user.appRole === "SUPER_ADMIN" ? "open" : "maintenance";
    case "DEV_ONLY":
      return seesUnreleased(user) ? "open" : "hidden";
    case "BETA": {
      const beta = config.modules[key]?.beta ?? EMPTY_AUDIENCE;
      return seesUnreleased(user) || inAudience(beta, subject) ? "open" : "hidden";
    }
    case "ACTIVE":
      return "open";
  }
}

/** A module is never more open than the modules it needs. */
export function moduleAccess(config: PlatformConfig, key: ModuleKey, subject: Subject): ModuleAccess {
  let worst = ownAccess(config, key, subject);
  for (const needed of MODULES[key].needs as readonly ModuleKey[]) {
    const access = moduleAccess(config, needed, subject);
    if (RANK[access] > RANK[worst]) worst = access;
  }
  return worst;
}

/** The modules that appear in someone's menus, with whether each is under maintenance. */
export function visibleModules(config: PlatformConfig, subject: Subject) {
  const visible: Partial<Record<ModuleKey, Exclude<ModuleAccess, "hidden">>> = {};
  for (const key of MODULE_KEYS) {
    const access = moduleAccess(config, key, subject);
    if (access !== "hidden") visible[key] = access;
  }
  return visible;
}

/**
 * Order of checks: module state, then an explicit block, then the person, their household,
 * their role, and finally the default. A flag can never open a module that is off.
 */
export function flagOn(config: PlatformConfig, key: FlagKey, subject: Subject): boolean {
  const info = FLAGS[key];
  if (info.module && moduleAccess(config, info.module, subject) !== "open") return false;
  const setting = config.flags[key];
  if (!setting) return info.defaultOn;
  const { user, householdId } = subject;
  if (setting.block.userIds.includes(user.id)) return false;
  if (householdId != null && setting.block.householdIds.includes(householdId)) return false;
  if (inAudience(setting.allow, subject)) return true;
  return setting.defaultOn;
}
