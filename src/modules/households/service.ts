import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { ClientSession, Types } from "mongoose";
import type { z } from "zod";
import { dateIn, endOfDay } from "@/lib/dates";
import { UserModel } from "@/modules/accounts/models";
import { stillActive, type HouseholdContext } from "@/server/access/household";
import { roleCan, type HouseholdRole } from "@/server/access/permissions";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "./models";
import type { createHouseholdSchema, householdSchema, inviteSchema, updateMemberSchema } from "./schema";

const INVITE_DAYS = 7;

type Person = { id: string; email: string };

export type HouseholdSummary = { id: string; name: string; role: HouseholdRole };

// Households

/** The households a person can open now. */
export async function listHouseholds(userId: string): Promise<HouseholdSummary[]> {
  const memberships = await HouseholdMemberModel.find({ userId, ...stillActive() })
    .setOptions({ acrossHouseholds: true })
    .lean();
  const roles = new Map(memberships.map((member) => [String(member.householdId), member.role]));
  const households = await HouseholdModel.find({ _id: { $in: [...roles.keys()] } }).lean();
  return households
    .map(({ _id, name }) => ({ id: String(_id), name, role: roles.get(String(_id))! }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Creates the household and its owner together. Sending the same form again returns the first result. */
export async function createHousehold(userId: string, input: z.output<typeof createHouseholdSchema>) {
  const find = () => HouseholdModel.findOne({ createdBy: userId, requestId: input.requestId }).lean();
  const existing = await find();
  if (existing) return { id: String(existing._id) };
  try {
    return await inTransaction(async (session) => {
      const [household] = await HouseholdModel.create([{ ...input, createdBy: userId }], { session });
      const householdId = household._id;
      await HouseholdMemberModel.create([{ householdId, userId, role: "OWNER" }], { session });
      await audit("household.created", userId, householdId, { householdId, session });
      return { id: String(householdId) };
    });
  } catch (error) {
    // The same form arrived twice at once, and the other one finished first.
    const other = (error as { code?: number }).code === 11000 && (await find());
    if (other) return { id: String(other._id) };
    throw error;
  }
}

export async function updateHousehold({ user, household }: HouseholdContext, input: z.output<typeof householdSchema>) {
  await inTransaction(async (session) => {
    await HouseholdModel.updateOne({ _id: household.id }, { $set: input }, { session });
    await audit("household.updated", user.id, household.id, { householdId: household.id, session });
  });
}

// Members

/** Emails are only included for people who manage members. */
export async function listMembers({ user, role, household }: HouseholdContext) {
  const members = await HouseholdMemberModel.find({ householdId: household.id }).sort({ createdAt: 1 }).lean();
  const users = await UserModel.find({ _id: { $in: members.map((member) => member.userId) } }).lean();
  const byId = new Map(users.map((person) => [String(person._id), person]));
  const now = new Date();
  return members.map((member) => {
    const person = byId.get(String(member.userId));
    return {
      id: String(member._id),
      name: person?.name ?? "Deleted account",
      email: roleCan(role, "members.manage") ? (person?.email ?? null) : null,
      role: member.role,
      isYou: String(member.userId) === user.id,
      accessEndsOn: lastDay(member.expiresAt, household.timezone),
      hasEnded: member.expiresAt !== null && member.expiresAt <= now,
    };
  });
}

export async function updateMember(context: HouseholdContext, input: z.output<typeof updateMemberSchema>) {
  const { user, household } = context;
  const expiresAt = accessEnd(input.accessEndsOn, household.timezone);
  await inTransaction(async (session) => {
    const member = await findManageable(context, input.memberId, session);
    // Checking the role again here covers someone becoming the owner in the meantime.
    const { matchedCount } = await HouseholdMemberModel.updateOne(
      { _id: member._id, householdId: household.id, role: { $ne: "OWNER" } },
      { $set: { role: input.role, expiresAt } },
      { session },
    );
    if (!matchedCount) throw new ActionError("This person's role just changed. Reload the page.");
    if (!roleCan(input.role, "members.manage")) await revokeInvitationsFrom(household.id, member.userId, session);
    await audit("member.updated", user.id, member.userId, { householdId: household.id, session });
  });
}

export async function removeMember(context: HouseholdContext, memberId: string) {
  const { user, household } = context;
  await inTransaction(async (session) => {
    const member = await findManageable(context, memberId, session);
    await deleteMembership(household.id, member.userId, session);
    await audit("member.removed", user.id, member.userId, { householdId: household.id, session });
  });
}

export async function leaveHousehold({ user, household }: HouseholdContext) {
  await inTransaction(async (session) => {
    await deleteMembership(household.id, user.id, session);
    await audit("member.left", user.id, user.id, { householdId: household.id, session });
  });
}

export async function transferOwnership({ user, household }: HouseholdContext, memberId: string) {
  const householdId = household.id;
  await inTransaction(async (session) => {
    // The old owner goes first, because the database refuses two owners even for a moment.
    const demoted = await HouseholdMemberModel.updateOne(
      { householdId, userId: user.id, role: "OWNER" },
      { $set: { role: "FAMILY_ADMIN" } },
      { session },
    );
    const promoted = await HouseholdMemberModel.findOneAndUpdate(
      { _id: memberId, householdId, userId: { $ne: user.id }, ...stillActive() },
      { $set: { role: "OWNER", expiresAt: null } },
      { session },
    ).lean();
    if (!demoted.modifiedCount || !promoted) {
      throw new ActionError("Choose someone who is currently a member of this household.");
    }
    await audit("household.ownershipTransferred", user.id, promoted.userId, { householdId, session });
  });
}

/** Nobody manages the owner, or themselves. */
async function findManageable({ user, household }: HouseholdContext, memberId: string, session: ClientSession) {
  const member = await HouseholdMemberModel.findOne({ _id: memberId, householdId: household.id }, null, { session }).lean();
  if (!member) throw new ActionError("This person is no longer in the household.");
  if (member.role === "OWNER") throw new ActionError("The owner's access can't be changed.");
  if (String(member.userId) === user.id) throw new ActionError("You can't change your own access.");
  return member;
}

async function deleteMembership(householdId: string, userId: Types.ObjectId | string, session: ClientSession) {
  const { deletedCount } = await HouseholdMemberModel.deleteOne(
    { householdId, userId, role: { $ne: "OWNER" } },
    { session },
  );
  if (!deletedCount) throw new ActionError("The owner must hand over the household before leaving.");
  await revokeInvitationsFrom(householdId, userId, session);
}

/** Otherwise someone who lost access could come back through a link they made earlier. */
async function revokeInvitationsFrom(householdId: string, invitedBy: Types.ObjectId | string, session: ClientSession) {
  await InvitationModel.updateMany(
    { householdId, invitedBy, status: "PENDING" },
    { $set: { status: "REVOKED" } },
    { session },
  );
}

// Invitations

export async function listInvitations({ household }: HouseholdContext) {
  const invitations = await InvitationModel.find({ householdId: household.id, status: "PENDING" })
    .sort({ createdAt: 1 })
    .lean();
  const now = new Date();
  return invitations.map((invitation) => ({
    id: String(invitation._id),
    email: invitation.email,
    role: invitation.role,
    accessEndsOn: lastDay(invitation.accessExpiresAt, household.timezone),
    expiresAt: invitation.expiresAt.toISOString(),
    hasExpired: invitation.expiresAt <= now,
  }));
}

export async function inviteMember(context: HouseholdContext, input: z.output<typeof inviteSchema>) {
  const accessExpiresAt = accessEnd(input.accessEndsOn, context.household.timezone);
  return issueInvitation(context, { email: input.email, role: input.role, accessExpiresAt });
}

/** Links can't be shown again, so "resending" makes a new one and the old one stops working. */
export async function renewInvitation(context: HouseholdContext, invitationId: string) {
  const invitation = await InvitationModel.findOne({
    _id: invitationId,
    householdId: context.household.id,
    status: "PENDING",
  }).lean();
  if (!invitation) throw new ActionError("This invitation was already used or cancelled.");
  return issueInvitation(context, invitation);
}

async function issueInvitation(
  { user, household }: HouseholdContext,
  { email, role, accessExpiresAt }: { email: string; role: HouseholdRole; accessExpiresAt: Date | null },
) {
  if (accessExpiresAt && accessExpiresAt <= new Date()) {
    throw new ActionError("The last day of access has passed. Invite them again with a new date.");
  }
  const householdId = household.id;
  const person = await UserModel.findOne({ email }).lean();
  if (person && (await HouseholdMemberModel.exists({ householdId, userId: person._id, ...stillActive() }))) {
    throw new ActionError("This person is already in the household.");
  }

  const token = randomBytes(32).toString("base64url");
  await inTransaction(async (session) => {
    await InvitationModel.updateMany(
      { householdId, email, status: "PENDING" },
      { $set: { status: "REVOKED" } },
      { session },
    );
    const [invitation] = await InvitationModel.create(
      [{
        householdId, email, role, accessExpiresAt,
        tokenHash: hash(token),
        invitedBy: user.id,
        expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
      }],
      { session },
    );
    await audit("invitation.created", user.id, invitation._id, { householdId, session });
  });
  return { token, email, validDays: INVITE_DAYS };
}

export async function revokeInvitation({ user, household }: HouseholdContext, invitationId: string) {
  await inTransaction(async (session) => {
    const { modifiedCount } = await InvitationModel.updateOne(
      { _id: invitationId, householdId: household.id, status: "PENDING" },
      { $set: { status: "REVOKED" } },
      { session },
    );
    if (!modifiedCount) throw new ActionError("This invitation was already used or cancelled.");
    await audit("invitation.revoked", user.id, invitationId, { householdId: household.id, session });
  });
}

const usable = (token: string) => ({
  tokenHash: hash(token),
  status: "PENDING" as const,
  expiresAt: { $gt: new Date() },
});

/** What the invitation page may show to whoever has the link. Null when the link doesn't work. */
export async function previewInvitation(token: string, viewer: Person | null) {
  const invitation = await InvitationModel.findOne(usable(token)).setOptions({ acrossHouseholds: true }).lean();
  if (!invitation) return null;
  const [household, inviter] = await Promise.all([
    HouseholdModel.findById(invitation.householdId).lean(),
    UserModel.findById(invitation.invitedBy).lean(),
  ]);
  if (!household) return null;
  return {
    householdName: household.name,
    inviterName: inviter?.name ?? "Someone",
    role: invitation.role,
    accessEndsOn: lastDay(invitation.accessExpiresAt, household.timezone),
    // Partly hidden: emails aren't verified, so a stranger who finds the link mustn't learn which to register.
    emailHint: invitation.email.replace(/^(.{1,2}).*@/, "$1•••@"),
    isForViewer: viewer?.email === invitation.email,
  };
}

/** Needs both the link and an account with the invited email. */
export async function acceptInvitation(user: Person, token: string) {
  return inTransaction(async (session) => {
    // Claiming it first means a link can't be used twice. Any error below undoes the claim.
    const invitation = await InvitationModel.findOneAndUpdate(
      usable(token),
      { $set: { status: "ACCEPTED" } },
      { session, acrossHouseholds: true },
    ).lean();
    if (!invitation) throw new ActionError("This invitation has expired or was already used. Ask for a new link.");
    if (invitation.email !== user.email) throw new ActionError("This invitation is for a different email address.");
    const { householdId, role, accessExpiresAt } = invitation;
    if (accessExpiresAt && accessExpiresAt <= new Date()) {
      throw new ActionError("The access this invitation gave has already ended. Ask for a new link.");
    }
    if (await HouseholdMemberModel.exists({ householdId, userId: user.id, ...stillActive() }).session(session)) {
      throw new ActionError("You're already in this household.");
    }
    // Someone whose access ended before still has a membership, which starts again here.
    await HouseholdMemberModel.updateOne(
      { householdId, userId: user.id },
      { $set: { role, expiresAt: accessExpiresAt } },
      { session, upsert: true },
    );
    await audit("member.joined", user.id, user.id, { householdId, session });
    return { householdId: String(householdId) };
  });
}

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function accessEnd(lastDate: string, timezone: string) {
  if (!lastDate) return null;
  const end = endOfDay(lastDate, timezone);
  if (end <= new Date()) throw new ActionError("The last day of access must be today or later.");
  return end;
}

function lastDay(expiresAt: Date | null, timezone: string) {
  return expiresAt && dateIn(new Date(expiresAt.getTime() - 1), timezone);
}
