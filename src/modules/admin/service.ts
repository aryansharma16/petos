import "server-only";
import { Types } from "mongoose";
import type { z } from "zod";
import { PasswordResetRequestModel, UserModel, type UserStatus } from "@/modules/accounts/models";
import { HouseholdMemberModel, HouseholdModel, type HouseholdStatus } from "@/modules/households/models";
import { forgetConfig, getConfig } from "@/server/access/config";
import { FLAG_KEYS, FLAGS, MODULE_KEYS, MODULES, type FlagKey, type ModuleKey, type ModuleState } from "@/server/access/modules";
import {
  APP_PERMISSION_KEYS,
  appPermissionsOf,
  can,
  defaultAppPermissions,
  defaultHouseholdPermissions,
  EDITABLE_APP_ROLES,
  EDITABLE_HOUSEHOLD_PERMISSIONS,
  EDITABLE_HOUSEHOLD_ROLES,
  householdPermissionsOf,
  type AppPermission,
  type AppRole,
  type HouseholdRole,
} from "@/server/access/permissions";
import { EMPTY_AUDIENCE, moduleState, type Audience } from "@/server/access/resolve";
import { ActionError } from "@/server/action-error";
import { AUDIT_ACTIONS, AuditLogModel, audit, type AuditAction } from "@/server/audit";
import { getAuth } from "@/server/auth";
import { AppModuleModel, AppSettingsModel, FeatureFlagModel, RolePermissionModel, ThemeModel } from "./models";
import {
  PAGE_SIZE,
  type saveFlagSchema,
  type saveModuleSchema,
  type savePermissionsSchema,
  type settingsSchema,
  type themeSchema,
} from "./schema";

/** The person using the admin panel. */
export type Admin = { id: string; appRole: AppRole; permissions: AppPermission[] };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const search = (query: string, fields: string[]) =>
  query ? { $or: fields.map((field) => ({ [field]: { $regex: escape(query), $options: "i" } })) } : {};

// Overview

export async function overview(admin: Admin) {
  const config = await getConfig();
  const [users, households, passwordRequests] = await Promise.all([
    can(admin, "users.view") ? UserModel.countDocuments() : null,
    can(admin, "households.view") ? HouseholdModel.countDocuments({ status: { $ne: "SUSPENDED" } }) : null,
    can(admin, "users.issueTemporaryPassword") ? PasswordResetRequestModel.countDocuments({ status: "PENDING" }) : null,
  ]);
  const states = MODULE_KEYS.map((key) => moduleState(config, key));
  const count = (state: ModuleState) => states.filter((s) => s === state).length;
  return {
    users,
    households,
    passwordRequests,
    modules: { total: states.length, active: count("ACTIVE"), beta: count("BETA"), devOnly: count("DEV_ONLY"), maintenance: count("MAINTENANCE") },
    registration: config.registration,
  };
}

// Users

/** Admins handle ordinary accounts; only a super admin handles staff. Nobody handles themselves. */
function mayManageUser(admin: Admin, target: { _id: Types.ObjectId; appRole: AppRole }) {
  return String(target._id) !== admin.id && (admin.appRole === "SUPER_ADMIN" || target.appRole === "USER");
}

export async function listUsers(admin: Admin, { query = "", role, page = 0 }: { query?: string; role?: AppRole; page?: number }) {
  const filter = { ...search(query, ["name", "email"]), ...(role && { appRole: role }) };
  const users = await UserModel.find(filter)
    .sort({ createdAt: -1 })
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE + 1)
    .lean();
  return {
    hasMore: users.length > PAGE_SIZE,
    users: users.slice(0, PAGE_SIZE).map((user) => ({
      id: String(user._id),
      name: user.name,
      email: user.email,
      appRole: user.appRole ?? "USER",
      status: user.status ?? "ACTIVE",
      joinedAt: user.createdAt?.toISOString() ?? null,
      isYou: String(user._id) === admin.id,
      canSuspend: can(admin, "users.suspend") && mayManageUser(admin, user),
      canChangeRole: admin.appRole === "SUPER_ADMIN" && String(user._id) !== admin.id,
    })),
  };
}

async function findUser(userId: string) {
  const user = await UserModel.findById(userId).lean();
  if (!user) throw new ActionError("This account no longer exists.");
  return user;
}

/** The last active super admin can't be suspended or demoted, or nobody could run the platform. */
async function keepOneSuperAdmin(userId: Types.ObjectId) {
  const others = await UserModel.countDocuments({ _id: { $ne: userId }, appRole: "SUPER_ADMIN", status: "ACTIVE" });
  if (others === 0) throw new ActionError("This is the only active super admin. Make someone else a super admin first.");
}

/** Suspending also ends every session, so it works at once. */
export async function setUserStatus(admin: Admin, userId: string, status: UserStatus) {
  const user = await findUser(userId);
  if (!mayManageUser(admin, user)) throw new ActionError("You can't change this account.");
  if ((user.status ?? "ACTIVE") === status) return;
  if (status === "SUSPENDED" && user.appRole === "SUPER_ADMIN") await keepOneSuperAdmin(user._id);
  await UserModel.updateOne({ _id: user._id }, { $set: { status } });
  if (status === "SUSPENDED") {
    const { internalAdapter } = await (await getAuth()).$context;
    await internalAdapter.deleteUserSessions(userId);
  }
  await audit(status === "SUSPENDED" ? "user.suspended" : "user.restored", admin.id, user._id);
}

/** Only a super admin may call this; the action checks. */
export async function setAppRole(admin: Admin, userId: string, appRole: AppRole) {
  if (userId === admin.id) throw new ActionError("You can't change your own role.");
  const user = await findUser(userId);
  const from = user.appRole ?? "USER";
  if (from === appRole) return;
  if (from === "SUPER_ADMIN") await keepOneSuperAdmin(user._id);
  await UserModel.updateOne({ _id: user._id }, { $set: { appRole } });
  await audit("user.roleChanged", admin.id, user._id, { details: { from, to: appRole } });
}

export async function addDeveloper(admin: Admin, email: string) {
  const user = await UserModel.findOne({ email }).lean();
  if (!user) throw new ActionError("No account uses this email.");
  if ((user.appRole ?? "USER") !== "USER") {
    throw new ActionError(`This account is already a ${user.appRole.toLowerCase().replace("_", " ")}.`);
  }
  await setAppRole(admin, String(user._id), "DEVELOPER");
}

// Households. Admins see names, members and counts, never pets' records or photos.

export async function listHouseholdsForAdmin(admin: Admin, { query = "", page = 0 }: { query?: string; page?: number }) {
  const filter = Types.ObjectId.isValid(query) && query.length === 24 ? { _id: query } : search(query, ["name"]);
  const households = await HouseholdModel.find(filter)
    .sort({ createdAt: -1 })
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE + 1)
    .lean();
  const shown = households.slice(0, PAGE_SIZE);
  const members = await HouseholdMemberModel.find({ householdId: { $in: shown.map((h) => h._id) } })
    .setOptions({ acrossHouseholds: true })
    .lean();
  const people = await UserModel.find({ _id: { $in: members.map((m) => m.userId) } }).lean();
  const byId = new Map(people.map((person) => [String(person._id), person]));
  return {
    hasMore: households.length > PAGE_SIZE,
    households: shown.map((household) => {
      const own = members.filter((member) => String(member.householdId) === String(household._id));
      return {
        id: String(household._id),
        name: household.name,
        type: household.type,
        status: (household.status ?? "ACTIVE") as HouseholdStatus,
        createdAt: household.createdAt.toISOString(),
        members: own.map((member) => {
          const person = byId.get(String(member.userId));
          return { name: person?.name ?? "Deleted account", email: person?.email ?? null, role: member.role as HouseholdRole };
        }),
        canSuspend: can(admin, "households.suspend"),
      };
    }),
  };
}

export async function setHouseholdStatus(admin: Admin, householdId: string, status: HouseholdStatus) {
  const { matchedCount, modifiedCount } = await HouseholdModel.updateOne({ _id: householdId }, { $set: { status } });
  if (!matchedCount) throw new ActionError("This household no longer exists.");
  if (!modifiedCount) return;
  await audit(status === "SUSPENDED" ? "household.suspended" : "household.restored", admin.id, householdId, { householdId });
}

// Audiences: people are typed as emails and households as ids, and stored as ids.

async function resolveAudience({ emails, householdIds }: { emails: string[]; householdIds: string[] }) {
  const [users, households] = await Promise.all([
    UserModel.find({ email: { $in: emails } }).lean(),
    HouseholdModel.find({ _id: { $in: householdIds } }).lean(),
  ]);
  const unknownEmail = emails.find((email) => !users.some((user) => user.email === email));
  if (unknownEmail) throw new ActionError(`No account uses ${unknownEmail}.`);
  const unknownHousehold = householdIds.find((id) => !households.some((h) => String(h._id) === id.toLowerCase()));
  if (unknownHousehold) throw new ActionError(`No household has the id ${unknownHousehold}.`);
  return { userIds: users.map((user) => String(user._id)), householdIds: households.map((h) => String(h._id)) };
}

/** Turns stored ids back into emails and names for the forms. */
async function describeAudience(audience: { userIds: string[]; householdIds: string[] }) {
  const [users, households] = await Promise.all([
    UserModel.find({ _id: { $in: audience.userIds } }).lean(),
    HouseholdModel.find({ _id: { $in: audience.householdIds } }).lean(),
  ]);
  return {
    emails: users.map((user) => user.email),
    households: households.map((household) => ({ id: String(household._id), name: household.name })),
  };
}

// Modules

export async function listModules() {
  const config = await getConfig();
  return Promise.all(
    MODULE_KEYS.map(async (key) => {
      const setting = config.modules[key];
      const beta = setting?.beta ?? EMPTY_AUDIENCE;
      const defaultState: ModuleState = MODULES[key].defaultState;
      return {
        key,
        label: MODULES[key].label,
        needs: (MODULES[key].needs as readonly ModuleKey[]).map((needed) => MODULES[needed].label),
        state: moduleState(config, key),
        defaultState,
        /** What the Enabled switch turns back on. */
        restoreState: setting?.previousState ?? (defaultState === "INACTIVE" ? "ACTIVE" : defaultState),
        beta: { appRoles: beta.appRoles, ...(await describeAudience(beta)) },
      };
    }),
  );
}

export async function saveModule(admin: Admin, input: z.output<typeof saveModuleSchema>) {
  const config = await getConfig();
  const from = moduleState(config, input.key);
  const beta: Audience = { appRoles: input.beta.appRoles, ...(await resolveAudience(input.beta)) };
  const previous = config.modules[input.key]?.previousState ?? null;
  // Remember what was on before turning off, so the switch can turn it back on.
  const previousState = input.state === "INACTIVE" ? (from === "INACTIVE" ? previous : from) : previous;
  await AppModuleModel.updateOne(
    { _id: input.key },
    { $set: { state: input.state, previousState, beta, updatedBy: admin.id, updatedAt: new Date() } },
    { upsert: true },
  );
  forgetConfig();
  await audit("module.updated", admin.id, input.key, { details: { from, to: input.state } });
}

// Feature flags

export async function listFlags() {
  const config = await getConfig();
  return Promise.all(
    FLAG_KEYS.map(async (key) => {
      const info = FLAGS[key];
      const setting = config.flags[key];
      const allow = setting?.allow ?? EMPTY_AUDIENCE;
      const block = setting?.block ?? { userIds: [], householdIds: [] };
      return {
        key,
        label: info.label,
        description: info.description,
        module: info.module ? MODULES[info.module as ModuleKey].label : null,
        defaultOn: setting?.defaultOn ?? (info.defaultOn as boolean),
        allow: { appRoles: allow.appRoles, ...(await describeAudience(allow)) },
        block: await describeAudience(block),
      };
    }),
  );
}

export async function saveFlag(admin: Admin, input: z.output<typeof saveFlagSchema>) {
  const [allow, block] = await Promise.all([resolveAudience(input.allow), resolveAudience(input.block)]);
  await FeatureFlagModel.updateOne(
    { _id: input.key },
    {
      $set: {
        defaultOn: input.defaultOn,
        allow: { appRoles: input.allow.appRoles, ...allow },
        block,
        updatedBy: admin.id,
        updatedAt: new Date(),
      },
    },
    { upsert: true },
  );
  forgetConfig();
  await audit("flag.updated", admin.id, input.key as FlagKey, { details: { defaultOn: String(input.defaultOn) } });
}

// Roles and permissions. Only a super admin may change them; the action checks.

export async function permissionMatrix() {
  const { roles } = await getConfig();
  return {
    app: EDITABLE_APP_ROLES.map((role) => ({
      role,
      permissions: appPermissionsOf(role, roles),
      defaults: [...defaultAppPermissions(role)],
    })),
    household: EDITABLE_HOUSEHOLD_ROLES.map((role) => ({
      role,
      permissions: householdPermissionsOf(role, roles),
      defaults: [...defaultHouseholdPermissions(role)],
    })),
  };
}

/** Stores only the difference from the defaults in code, so later defaults still reach roles nobody changed. */
export async function savePermissions(admin: Admin, input: z.output<typeof savePermissionsSchema>) {
  const editable: readonly string[] = input.scope === "app" ? APP_PERMISSION_KEYS : EDITABLE_HOUSEHOLD_PERMISSIONS;
  const unknown = input.permissions.find((permission) => !editable.includes(permission));
  if (unknown) throw new ActionError(`${unknown} can't be given to this role.`);
  const defaults: readonly string[] =
    input.scope === "app"
      ? defaultAppPermissions(input.role)
      : defaultHouseholdPermissions(input.role as HouseholdRole);
  const wanted = new Set(input.permissions);
  const grant = [...wanted].filter((permission) => !defaults.includes(permission));
  const revoke = defaults.filter((permission) => !wanted.has(permission));
  const id = `${input.scope}:${input.role}`;
  if (grant.length || revoke.length) {
    await RolePermissionModel.updateOne(
      { _id: id },
      { $set: { grant, revoke, updatedBy: admin.id, updatedAt: new Date() } },
      { upsert: true },
    );
  } else {
    await RolePermissionModel.deleteOne({ _id: id });
  }
  forgetConfig();
  await audit("permissions.updated", admin.id, id, {
    details: { granted: grant.join(", ") || "none", removed: revoke.join(", ") || "none" },
  });
}

// Themes

export async function listThemes() {
  const themes = await ThemeModel.find().sort({ name: 1 }).lean();
  return themes.map((theme) => ({
    id: String(theme._id),
    name: theme.name,
    seeds: { primary: theme.seeds.primary, secondary: theme.seeds.secondary, tertiary: theme.seeds.tertiary },
  }));
}

export async function publishTheme(admin: Admin, input: z.output<typeof themeSchema>) {
  const seeds = {
    primary: input.seeds.primary.toLowerCase(),
    secondary: input.seeds.secondary.toLowerCase(),
    tertiary: input.seeds.tertiary.toLowerCase(),
  };
  try {
    const [theme] = await ThemeModel.create([{ name: input.name, seeds, createdBy: admin.id }]);
    await audit("theme.published", admin.id, theme._id, { details: { name: input.name } });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new ActionError("A theme with this name already exists.");
    throw error;
  }
}

/** People who chose it keep its colors as their own. */
export async function removeTheme(admin: Admin, themeId: string) {
  const theme = await ThemeModel.findOneAndDelete({ _id: themeId }).lean();
  if (!theme) throw new ActionError("This theme was already removed.");
  await audit("theme.removed", admin.id, theme._id, { details: { name: theme.name } });
}

// Settings

export async function saveSettings(admin: Admin, input: z.output<typeof settingsSchema>) {
  const from = (await getConfig()).registration;
  await AppSettingsModel.updateOne(
    { _id: "platform" },
    { $set: { registration: input.registration, updatedBy: admin.id, updatedAt: new Date() } },
    { upsert: true },
  );
  forgetConfig();
  await audit("settings.updated", admin.id, "registration", { details: { from, to: input.registration } });
}

// Audit log

export const AUDIT_AREAS = {
  user: "Accounts",
  household: "Households",
  member: "Members",
  invitation: "Invitations",
  module: "Modules",
  flag: "Feature flags",
  permissions: "Permissions",
  theme: "Themes",
  settings: "Settings",
} as const;
export type AuditArea = keyof typeof AUDIT_AREAS;

/** Newest first. `before` is the id of the last entry already shown. */
export async function listAudit({ area, before }: { area?: AuditArea; before?: string }) {
  const actions = area ? (Object.keys(AUDIT_ACTIONS) as AuditAction[]).filter((a) => a.startsWith(`${area}.`)) : null;
  const entries = await AuditLogModel.find({
    ...(actions && { action: { $in: actions } }),
    ...(before && { _id: { $lt: before } }),
  })
    .sort({ _id: -1 })
    .limit(PAGE_SIZE + 1)
    .lean();
  const shown = entries.slice(0, PAGE_SIZE);
  const ids = (pick: (entry: (typeof shown)[number]) => Types.ObjectId | null | undefined) =>
    shown.map(pick).filter((id): id is Types.ObjectId => Boolean(id));
  const [users, households] = await Promise.all([
    UserModel.find({ _id: { $in: [...ids((e) => e.actorId), ...ids((e) => e.targetId)] } }).lean(),
    HouseholdModel.find({ _id: { $in: [...ids((e) => e.householdId), ...ids((e) => e.targetId)] } }).lean(),
  ]);
  const person = new Map(users.map((user) => [String(user._id), `${user.name} (${user.email})`]));
  const home = new Map(households.map((household) => [String(household._id), household.name]));
  return {
    hasMore: entries.length > PAGE_SIZE,
    entries: shown.map((entry) => {
      const target = entry.targetId ? String(entry.targetId) : null;
      return {
        id: String(entry._id),
        at: entry.createdAt.toISOString(),
        action: entry.action,
        summary: AUDIT_ACTIONS[entry.action] ?? entry.action,
        actor: entry.actorId ? (person.get(String(entry.actorId)) ?? "Deleted account") : "Setup command",
        target: entry.targetKey ?? (target && (person.get(target) ?? home.get(target))) ?? null,
        household: entry.householdId ? (home.get(String(entry.householdId)) ?? "Deleted household") : null,
        details: Object.entries(entry.details ?? {}).map(([key, value]) => `${key}: ${value}`),
      };
    }),
  };
}

/** For the count badge next to Password requests. */
export async function adminBadges(admin: Admin) {
  if (!can(admin, "users.issueTemporaryPassword")) return { passwordRequests: 0 };
  return { passwordRequests: await PasswordResetRequestModel.countDocuments({ status: "PENDING" }) };
}

