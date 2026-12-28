"use server";

import { userAction } from "@/server/action";
import {
  appRoleSchema,
  developerSchema,
  householdStatusSchema,
  saveFlagSchema,
  saveModuleSchema,
  savePermissionsSchema,
  settingsSchema,
  themeIdSchema,
  themeSchema,
  userStatusSchema,
} from "./schema";
import * as admin from "./service";

export const setUserStatus = userAction({
  schema: userStatusSchema,
  permission: "users.suspend",
  handler: (user, { userId, status }) => admin.setUserStatus(user, userId, status),
});

export const setAppRole = userAction({
  schema: appRoleSchema,
  permission: "SUPER_ADMIN",
  handler: (user, { userId, appRole }) => admin.setAppRole(user, userId, appRole),
});

export const addDeveloper = userAction({
  schema: developerSchema,
  permission: "SUPER_ADMIN",
  handler: (user, { email }) => admin.addDeveloper(user, email),
});

export const setHouseholdStatus = userAction({
  schema: householdStatusSchema,
  permission: "households.suspend",
  handler: (user, { householdId, status }) => admin.setHouseholdStatus(user, householdId, status),
});

export const saveModule = userAction({
  schema: saveModuleSchema,
  permission: "modules.manage",
  handler: (user, input) => admin.saveModule(user, input),
});

export const saveFlag = userAction({
  schema: saveFlagSchema,
  permission: "flags.manage",
  handler: (user, input) => admin.saveFlag(user, input),
});

export const savePermissions = userAction({
  schema: savePermissionsSchema,
  permission: "SUPER_ADMIN",
  handler: (user, input) => admin.savePermissions(user, input),
});

export const publishTheme = userAction({
  schema: themeSchema,
  permission: "themes.manage",
  handler: (user, input) => admin.publishTheme(user, input),
});

export const removeTheme = userAction({
  schema: themeIdSchema,
  permission: "themes.manage",
  handler: (user, { themeId }) => admin.removeTheme(user, themeId),
});

export const saveSettings = userAction({
  schema: settingsSchema,
  permission: "settings.manage",
  handler: (user, input) => admin.saveSettings(user, input),
});
