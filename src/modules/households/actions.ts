"use server";

import { z } from "zod";
import { householdAction, userAction } from "@/server/action";
import {
  createHouseholdSchema,
  householdSchema,
  invitationIdSchema,
  inviteSchema,
  memberIdSchema,
  tokenSchema,
  updateMemberSchema,
} from "./schema";
import * as households from "./service";

const HOUR = 60 * 60;
const inviteLimit = { name: "invite", max: 30, windowSeconds: HOUR };

export const createHousehold = userAction({
  schema: createHouseholdSchema,
  limit: { name: "create-household", max: 10, windowSeconds: HOUR },
  handler: (user, input) => households.createHousehold(user.id, input),
});

export const acceptInvitation = userAction({
  schema: tokenSchema,
  limit: { name: "accept-invitation", max: 20, windowSeconds: HOUR },
  handler: (user, { token }) => households.acceptInvitation(user, token),
});

export const updateHousehold = householdAction({
  schema: householdSchema,
  permission: "household.update",
  handler: (context, input) => households.updateHousehold(context, input),
});

export const transferOwnership = householdAction({
  schema: memberIdSchema,
  permission: "household.transfer",
  handler: (context, { memberId }) => households.transferOwnership(context, memberId),
});

export const leaveHousehold = householdAction({
  schema: z.object({}),
  permission: null,
  handler: (context) => households.leaveHousehold(context),
});

export const inviteMember = householdAction({
  schema: inviteSchema,
  permission: "members.manage",
  limit: inviteLimit,
  handler: (context, input) => households.inviteMember(context, input),
});

export const renewInvitation = householdAction({
  schema: invitationIdSchema,
  permission: "members.manage",
  limit: inviteLimit,
  handler: (context, { invitationId }) => households.renewInvitation(context, invitationId),
});

export const revokeInvitation = householdAction({
  schema: invitationIdSchema,
  permission: "members.manage",
  handler: (context, { invitationId }) => households.revokeInvitation(context, invitationId),
});

export const updateMember = householdAction({
  schema: updateMemberSchema,
  permission: "members.manage",
  handler: (context, input) => households.updateMember(context, input),
});

export const removeMember = householdAction({
  schema: memberIdSchema,
  permission: "members.manage",
  handler: (context, { memberId }) => households.removeMember(context, memberId),
});
