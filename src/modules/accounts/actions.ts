"use server";

import { publicAction, userAction } from "@/server/action";
import { appearanceSchema } from "@/theme/appearance";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  profileSchema,
  requestIdSchema,
} from "./schema";
import * as accounts from "./service";

const HOUR = 60 * 60;

export const requestPasswordReset = publicAction({
  schema: forgotPasswordSchema,
  limit: { name: "password-reset", max: 5, windowSeconds: HOUR },
  handler: ({ email }) => accounts.requestPasswordReset(email),
});

export const changePassword = userAction({
  schema: changePasswordSchema,
  limit: { name: "change-password", max: 10, windowSeconds: HOUR },
  allowTemporaryPassword: true,
  handler: (user, input) =>
    accounts.changePassword(user.id, input.currentPassword, input.newPassword),
});

export const updateProfile = userAction({
  schema: profileSchema,
  handler: (user, { name }) => accounts.updateProfile(user.id, name),
});

export const saveAppearance = userAction({
  schema: appearanceSchema,
  handler: (user, appearance) => accounts.saveAppearance(user.id, appearance),
});

export const issueTemporaryPassword = userAction({
  schema: requestIdSchema,
  permission: "users.issueTemporaryPassword",
  handler: (user, { requestId }) => accounts.issueTemporaryPassword(user, requestId),
});

export const dismissPasswordRequest = userAction({
  schema: requestIdSchema,
  permission: "users.issueTemporaryPassword",
  handler: (user, { requestId }) => accounts.dismissPasswordRequest(user, requestId),
});
