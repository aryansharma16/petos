import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { ClientSession, Types } from "mongoose";
import type { z } from "zod";
import { dateIn, endOfDay } from "@/lib/dates";
import { UserModel } from "@/modules/accounts/models";
import { getConfig } from "@/server/access/config";
import { hasPermission, notSuspended, petScopeOf, stillActive, type HouseholdContext } from "@/server/access/household";
import type { ModuleKey } from "@/server/access/modules";
import { householdPermissionsOf, type AppRole, type HouseholdRole } from "@/server/access/permissions";
import { visibleModules, type ModuleAccess } from "@/server/access/resolve";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { deleteAllIn as deleteActivities } from "@/modules/activities/service";
import { deleteAllIn as deleteExpenses } from "@/modules/expenses/service";
import { deleteAllIn as deleteHabitats } from "@/modules/habitats/service";
import { deleteAllIn as deleteHealth } from "@/modules/health/service";
import { deleteAllIn as deleteFoundPages } from "@/modules/identity/service";
import { deleteAllIn as deleteNutrition } from "@/modules/nutrition/service";
import { checkChoices, deleteAllIn as deletePets, namesOf } from "@/modules/pets/service";
import { deleteAllIn as deleteReminders } from "@/modules/reminders/service";
import { deleteAllIn as deletePapers } from "@/modules/papers/service";
import { deleteAllIn as deleteVets } from "@/modules/vets/service";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "./models";
import {
  limitsPets,
  type createHouseholdSchema,
  type householdSchema,
  type inviteSchema,
  type PetScopeChoice,
  type updateMemberSchema,
} from "./schema";

const INVITE_DAYS = 7;

type Person = { id: string; email: string };

export type HouseholdSummary = {
  id: string;
  name: string;
  role: HouseholdRole;
  /** Suspended households are listed so people know why, but can't be opened. */
  suspended: boolean;
  /** The modules this person sees in this household's menus. */
  modules: Partial<Record<ModuleKey, Exclude<ModuleAccess, "hidden">>>;
  /** Whether "Add a pet" makes sense for this person here. */
  canAddPets: boolean;
};

// Households

/** The households a person belongs to now. */
export async function listHouseholds(user: { id: string; appRole: AppRole }): Promise<HouseholdSummary[]> {
  const [memberships, config] = await Promise.all([
    HouseholdMemberModel.find({ userId: user.id, ...stillActive() }).setOptions({ acrossHouseholds: true }).lean(),
    getConfig(),
  ]);
  const byHousehold = new Map(memberships.map((member) => [String(member.householdId), member]));
  const households = await HouseholdModel.find({ _id: { $in: [...byHousehold.keys()] } }).lean();
  return households
    .map(({ _id, name, status }) => {
      const id = String(_id);
      const member = byHousehold.get(id)!;
      return {
        id,
        name,
        role: member.role,
        suspended: status === "SUSPENDED",
        modules: visibleModules(config, { user, householdId: id }),
        canAddPets: householdPermissionsOf(member.role, config.roles).includes("pets.edit") && petScopeOf(member).all,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Removes the household and everything in it. Each later module that stores household data must
 * add its collection here. The audit log keeps that it happened.
 */
export async function deleteHousehold({ user, household }: HouseholdContext, confirmName: string) {
  if (confirmName.trim() !== household.name) throw new ActionError("Type the household's name exactly to confirm.");
  const householdId = household.id;
  await inTransaction(async (session) => {
    // Every collection a household owns. tests/integration checks that none is missed.
    await deleteHealth(householdId, session);
    await deleteReminders(householdId, session);
    await deleteNutrition(householdId, session);
    await deleteExpenses(householdId, session);
    await deleteActivities(householdId, session);
    await deleteHabitats(householdId, session);
    await deleteVets(householdId, session);
    await deletePapers(householdId, session);
    await deleteFoundPages(householdId, session);
    await deletePets(householdId, session);
    await InvitationModel.deleteMany({ householdId }, { session });
    await HouseholdMemberModel.deleteMany({ householdId }, { session });
    const { deletedCount } = await HouseholdModel.deleteOne({ _id: householdId }, { session });
    if (!deletedCount) throw new ActionError("This household was already deleted.");
    await audit("household.deleted", user.id, householdId, { householdId, session, details: { name: household.name } });
  });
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
export async function listMembers(context: HouseholdContext) {
  const { user, household } = context;
  const showEmails = hasPermission(context, "members.manage");
  const members = await HouseholdMemberModel.find({ householdId: household.id }).sort({ createdAt: 1 }).lean();
  const users = await UserModel.find({ _id: { $in: members.map((member) => member.userId) } }).lean();
  const byId = new Map(users.map((person) => [String(person._id), person]));
  const now = new Date();
  return Promise.all(
    members.map(async (member) => {
      const person = byId.get(String(member.userId));
      return {
        id: String(member._id),
        name: person?.name ?? "Deleted account",
        email: showEmails ? (person?.email ?? null) : null,
        role: member.role,
        isYou: String(member.userId) === user.id,
        accessEndsOn: lastDay(member.expiresAt, household.timezone),
        hasEnded: member.expiresAt !== null && member.expiresAt <= now,
        // Which pets someone sees is shown only to people who manage members.
        petAccess: showEmails ? await petAccessOf(household.id, member) : null,
      };
    }),
  );
}

type StoredScope = { role: HouseholdRole; petScope?: PetScopeChoice | null; petIds?: Types.ObjectId[]; groupIds?: Types.ObjectId[] };

/** The stored choice, for the form, and the names of what it allows, for the list. */
async function petAccessOf(householdId: string, stored: StoredScope) {
  const petIds = (stored.petIds ?? []).map(String);
  const groupIds = (stored.groupIds ?? []).map(String);
  const limited = limitsPets({ role: stored.role, petScope: stored.petScope ?? "ALL" });
  return {
    petScope: limited ? ("SELECTED" as const) : ("ALL" as const),
    petIds: limited ? petIds : [],
    groupIds: limited ? groupIds : [],
    names: limited ? await namesOf(householdId, { petIds, groupIds }) : null,
  };
}

type ScopeInput = { role: HouseholdRole; petScope: PetScopeChoice; petIds: string[]; groupIds: string[] };

/**
 * What gets stored. Only caregivers and viewers can be limited, only to pets the person giving
 * access sees, and someone who sees only some pets can't give access to all of them.
 */
async function chosenScope(context: HouseholdContext, input: ScopeInput) {
  if (!limitsPets(input)) {
    if (!context.petScope.all) {
      throw new ActionError("You see only some of the pets, so choose a caregiver or viewer role and the pets they may see.");
    }
    return { petScope: "ALL" as const, petIds: [], groupIds: [] };
  }
  const petIds = [...new Set(input.petIds)];
  const groupIds = [...new Set(input.groupIds)];
  await checkChoices(context, petIds, groupIds);
  return { petScope: "SELECTED" as const, petIds, groupIds };
}

export async function updateMember(context: HouseholdContext, input: z.output<typeof updateMemberSchema>) {
  const { user, household } = context;
  const expiresAt = accessEnd(input.accessEndsOn, household.timezone);
  const scope = await chosenScope(context, input);
  await inTransaction(async (session) => {
    const member = await findManageable(context, input.memberId, session);
    // Checking the role again here covers someone becoming the owner in the meantime.
    const { matchedCount } = await HouseholdMemberModel.updateOne(
      { _id: member._id, householdId: household.id, role: { $ne: "OWNER" } },
      { $set: { role: input.role, expiresAt, ...scope } },
      { session },
    );
    if (!matchedCount) throw new ActionError("This person's role just changed. Reload the page.");
    if (!householdPermissionsOf(input.role, context.config.roles).includes("members.manage")) {
      await revokeInvitationsFrom(household.id, member.userId, session);
    }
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
  return Promise.all(
    invitations.map(async (invitation) => ({
      id: String(invitation._id),
      email: invitation.email,
      role: invitation.role,
      accessEndsOn: lastDay(invitation.accessExpiresAt, household.timezone),
      expiresAt: invitation.expiresAt.toISOString(),
      hasExpired: invitation.expiresAt <= now,
      petNames: (await petAccessOf(household.id, invitation)).names,
    })),
  );
}

export async function inviteMember(context: HouseholdContext, input: z.output<typeof inviteSchema>) {
  const accessExpiresAt = accessEnd(input.accessEndsOn, context.household.timezone);
  const scope = await chosenScope(context, input);
  return issueInvitation(context, { email: input.email, role: input.role, accessExpiresAt, ...scope });
}

/** Links can't be shown again, so "resending" makes a new one and the old one stops working. */
export async function renewInvitation(context: HouseholdContext, invitationId: string) {
  const invitation = await InvitationModel.findOne({
    _id: invitationId,
    householdId: context.household.id,
    status: "PENDING",
  }).lean();
  if (!invitation) throw new ActionError("This invitation was already used or cancelled.");
  // Someone who sees only some pets can't renew a link that gives more.
  if (!context.petScope.all && !limitsPets({ role: invitation.role, petScope: invitation.petScope ?? "ALL" })) {
    throw new ActionError("You see only some of the pets, so you can't renew this invitation.");
  }
  return issueInvitation(context, invitation);
}

async function issueInvitation(
  { user, household }: HouseholdContext,
  {
    email, role, accessExpiresAt, petScope = "ALL", petIds = [], groupIds = [],
  }: {
    email: string;
    role: HouseholdRole;
    accessExpiresAt: Date | null;
    petScope?: PetScopeChoice;
    petIds?: readonly (string | Types.ObjectId)[];
    groupIds?: readonly (string | Types.ObjectId)[];
  },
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
        householdId, email, role, accessExpiresAt, petScope, petIds: [...petIds], groupIds: [...groupIds],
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
  if (!household || household.status === "SUSPENDED") return null;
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
    const { householdId, role, accessExpiresAt, petScope = "ALL", petIds = [], groupIds = [] } = invitation;
    if (accessExpiresAt && accessExpiresAt <= new Date()) {
      throw new ActionError("The access this invitation gave has already ended. Ask for a new link.");
    }
    if (!(await HouseholdModel.exists({ _id: householdId, ...notSuspended() }).session(session))) {
      throw new ActionError("This invitation has expired or was already used. Ask for a new link.");
    }
    if (await HouseholdMemberModel.exists({ householdId, userId: user.id, ...stillActive() }).session(session)) {
      throw new ActionError("You're already in this household.");
    }
    // Someone whose access ended before still has a membership, which starts again here.
    await HouseholdMemberModel.updateOne(
      { householdId, userId: user.id },
      { $set: { role, expiresAt: accessExpiresAt, petScope, petIds, groupIds } },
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
