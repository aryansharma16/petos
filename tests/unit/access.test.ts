import { describe, expect, it } from "vitest";
import { MODULE_KEYS, MODULES, type ModuleKey, type ModuleState } from "@/server/access/modules";
import {
  APP_PERMISSION_KEYS,
  appPermissionsOf,
  can,
  householdPermissionsOf,
  isStaff,
  type AppRole,
} from "@/server/access/permissions";
import {
  DEFAULT_CONFIG,
  EMPTY_AUDIENCE,
  flagOn,
  moduleAccess,
  visibleModules,
  type Audience,
  type FlagSetting,
  type PlatformConfig,
} from "@/server/access/resolve";

const person = (appRole: AppRole = "USER", id = "u1") => ({ user: { id, appRole }, householdId: "h1" });

function withModule(key: ModuleKey, state: ModuleState, beta: Partial<Audience> = {}): PlatformConfig {
  return {
    ...DEFAULT_CONFIG,
    modules: { [key]: { state, previousState: null, beta: { ...EMPTY_AUDIENCE, ...beta } } },
  };
}

describe("module states", () => {
  const cases: [ModuleState, Record<AppRole, string>][] = [
    ["ACTIVE", { SUPER_ADMIN: "open", ADMIN: "open", DEVELOPER: "open", USER: "open" }],
    ["BETA", { SUPER_ADMIN: "open", ADMIN: "hidden", DEVELOPER: "open", USER: "hidden" }],
    ["DEV_ONLY", { SUPER_ADMIN: "open", ADMIN: "hidden", DEVELOPER: "open", USER: "hidden" }],
    ["MAINTENANCE", { SUPER_ADMIN: "open", ADMIN: "maintenance", DEVELOPER: "maintenance", USER: "maintenance" }],
    ["INACTIVE", { SUPER_ADMIN: "hidden", ADMIN: "hidden", DEVELOPER: "hidden", USER: "hidden" }],
  ];
  it.each(cases)("%s", (state, expected) => {
    const config = withModule("reminders", state);
    for (const [role, access] of Object.entries(expected)) {
      expect(moduleAccess(config, "reminders", person(role as AppRole)), role).toBe(access);
    }
  });

  it("opens a beta module to the chosen people, households and roles only", () => {
    const config = withModule("reminders", "BETA", { userIds: ["u2"], householdIds: ["h9"], appRoles: ["ADMIN"] });
    expect(moduleAccess(config, "reminders", person("USER", "u2"))).toBe("open");
    expect(moduleAccess(config, "reminders", { user: { id: "u3", appRole: "USER" }, householdId: "h9" })).toBe("open");
    expect(moduleAccess(config, "reminders", person("ADMIN"))).toBe("open");
    expect(moduleAccess(config, "reminders", person("USER", "u3"))).toBe("hidden");
  });

  it("keeps a module no more open than the modules it needs", () => {
    const config: PlatformConfig = {
      ...DEFAULT_CONFIG,
      modules: {
        pets: { state: "MAINTENANCE", previousState: null, beta: EMPTY_AUDIENCE },
        health: { state: "ACTIVE", previousState: null, beta: EMPTY_AUDIENCE },
        vaccinations: { state: "ACTIVE", previousState: null, beta: EMPTY_AUDIENCE },
      },
    };
    expect(moduleAccess(config, "vaccinations", person())).toBe("maintenance");
    config.modules.pets!.state = "INACTIVE";
    expect(moduleAccess(config, "vaccinations", person())).toBe("hidden");
    expect(moduleAccess(config, "vaccinations", person("SUPER_ADMIN"))).toBe("hidden");
  });

  it("starts unbuilt modules in development, and only declares modules that exist", () => {
    const unbuilt = MODULE_KEYS.filter((key) => (MODULES[key].defaultState as string) === "DEV_ONLY");
    for (const key of unbuilt) {
      expect(moduleAccess(DEFAULT_CONFIG, key, person())).toBe("hidden");
      expect(moduleAccess(DEFAULT_CONFIG, key, person("DEVELOPER"))).toBe("open");
    }
    const built = MODULE_KEYS.filter((key) => !unbuilt.includes(key));
    expect(visibleModules(DEFAULT_CONFIG, person())).toEqual(Object.fromEntries(built.map((key) => [key, "open"])));
    for (const key of MODULE_KEYS) {
      for (const needed of MODULES[key].needs) expect(MODULE_KEYS).toContain(needed);
    }
  });
});

describe("feature flags", () => {
  const setting = (change: Partial<FlagSetting>): PlatformConfig => ({
    ...DEFAULT_CONFIG,
    flags: {
      "overview.weightTrends": {
        defaultOn: false,
        allow: EMPTY_AUDIENCE,
        block: { userIds: [], householdIds: [] },
        ...change,
      },
    },
  });

  it("uses the default from code until changed", () => {
    expect(flagOn(DEFAULT_CONFIG, "overview.weightTrends", person())).toBe(true);
    expect(flagOn(setting({}), "overview.weightTrends", person())).toBe(false);
  });

  it("checks block, then person, household and role, then the default", () => {
    const allowed = setting({ allow: { appRoles: ["DEVELOPER"], userIds: ["u2"], householdIds: ["h1"] } });
    expect(flagOn(allowed, "overview.weightTrends", person("USER", "u2"))).toBe(true);
    expect(flagOn(allowed, "overview.weightTrends", person("USER", "u3"))).toBe(true); // in household h1
    expect(flagOn(allowed, "overview.weightTrends", { user: { id: "u3", appRole: "DEVELOPER" } })).toBe(true);
    expect(flagOn(allowed, "overview.weightTrends", { user: { id: "u3", appRole: "USER" }, householdId: "h2" })).toBe(false);

    const blocked = setting({ defaultOn: true, allow: { ...EMPTY_AUDIENCE, userIds: ["u2"] }, block: { userIds: ["u2"], householdIds: ["h2"] } });
    expect(flagOn(blocked, "overview.weightTrends", person("USER", "u2"))).toBe(false);
    expect(flagOn(blocked, "overview.weightTrends", { user: { id: "u5", appRole: "SUPER_ADMIN" }, householdId: "h2" })).toBe(false);
    expect(flagOn(blocked, "overview.weightTrends", person("USER", "u5"))).toBe(true);
  });
});

describe("permissions", () => {
  it("gives super admins everything, users nothing, and admins the defaults", () => {
    expect(appPermissionsOf("SUPER_ADMIN")).toEqual(APP_PERMISSION_KEYS);
    expect(appPermissionsOf("USER", { "app:USER": { grant: ["modules.manage"], revoke: [] } })).toEqual([]);
    expect(appPermissionsOf("ADMIN")).toContain("users.suspend");
    expect(appPermissionsOf("ADMIN")).not.toContain("users.issueTemporaryPassword");
    expect(isStaff({ appRole: "DEVELOPER", permissions: [] })).toBe(false);
  });

  it("applies the admin panel's changes, ignoring unknown permissions", () => {
    const overrides = { "app:ADMIN": { grant: ["users.issueTemporaryPassword", "made.up"], revoke: ["users.suspend"] } };
    const permissions = appPermissionsOf("ADMIN", overrides);
    expect(permissions).toContain("users.issueTemporaryPassword");
    expect(permissions).not.toContain("users.suspend");
    expect(permissions).not.toContain("made.up");
    expect(can({ appRole: "ADMIN", permissions }, "users.issueTemporaryPassword")).toBe(true);
  });

  it("keeps owner-only permissions with the owner", () => {
    const overrides = {
      "household:MEMBER": { grant: ["members.manage", "household.delete", "household.transfer"], revoke: [] },
      "household:OWNER": { grant: [], revoke: ["members.manage"] },
    };
    expect(householdPermissionsOf("MEMBER", overrides)).toContain("members.manage");
    expect(householdPermissionsOf("MEMBER", overrides)).not.toContain("household.delete");
    expect(householdPermissionsOf("MEMBER", overrides)).not.toContain("household.transfer");
    expect(householdPermissionsOf("OWNER", overrides)).toContain("members.manage");
    expect(householdPermissionsOf("OWNER", overrides)).toContain("household.delete");
  });
});
