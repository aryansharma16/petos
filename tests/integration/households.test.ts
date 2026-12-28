import { randomUUID } from "node:crypto";
import { Schema, Types } from "mongoose";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/modules/households/actions";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "@/modules/households/models";
import * as households from "@/modules/households/service";
import { findHousehold } from "@/server/access/household";
import type { HouseholdRole } from "@/server/access/permissions";
import { AuditLogModel } from "@/server/audit";
import type { ActionResult } from "@/server/action";
import { connectDb } from "@/server/db/connection";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { actAs, register } from "./helpers";

vi.mock("next/headers", async () => {
  const { browser } = await import("./helpers");
  return { headers: async () => browser.headers };
});

type Person = Awaited<ReturnType<typeof register>>;
type Grantable = Exclude<HouseholdRole, "OWNER">;

const details = { name: "The Millers", type: "FAMILY", timezone: "Asia/Kolkata", currency: "INR" } as const;
const NO_PERMISSION = { ok: false, error: "You don't have permission to do that." };
const NO_ACCESS = { ok: false, error: "You no longer have access to this household." };

function data<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function newHousehold() {
  const owner = await register();
  const { id } = await households.createHousehold(owner.id, { ...details, requestId: randomUUID() });
  return { owner, id };
}

async function invite(by: Person, id: string, email: string, role: Grantable = "MEMBER", accessEndsOn = "") {
  actAs(by);
  return data(await actions.inviteMember(id, { email, role, accessEndsOn })).token;
}

async function join(owner: Person, id: string, role: Grantable, accessEndsOn = "") {
  const person = await register();
  const token = await invite(owner, id, person.email, role, accessEndsOn);
  actAs(person);
  data(await actions.acceptInvitation({ token }));
  return { ...person, memberId: await memberIdOf(id, person) };
}

const membership = (householdId: string, person: Person) =>
  HouseholdMemberModel.findOne({ householdId, userId: person.id }).lean();
const memberIdOf = async (id: string, person: Person) => String((await membership(id, person))!._id);

beforeAll(async () => {
  await connectDb();
  await Promise.all([HouseholdModel, HouseholdMemberModel, InvitationModel, AuditLogModel].map((model) => model.init()));
});
beforeEach(() => actAs());

describe("creating a household", () => {
  it("makes the creator its owner, and creates one however often the form is sent", async () => {
    const user = await register();
    actAs(user);
    const form = { ...details, requestId: randomUUID() };
    const results = await Promise.all([1, 2, 3].map(() => actions.createHousehold(form)));
    const again = await actions.createHousehold(form);
    const ids = new Set([...results, again].map((result) => data(result).id));
    expect(ids.size).toBe(1);
    expect(await households.listHouseholds(user)).toMatchObject([{ id: [...ids][0], name: details.name, role: "OWNER", suspended: false }]);
    expect(await HouseholdModel.countDocuments({ createdBy: user.id })).toBe(1);

    data(await actions.createHousehold({ ...form, requestId: randomUUID() }));
    expect(await households.listHouseholds(user)).toHaveLength(2);
  });

  it("leaves nothing behind when it fails half-way", async () => {
    const user = await register();
    const failure = vi.spyOn(HouseholdMemberModel, "create").mockRejectedValueOnce(new Error("connection lost"));
    await expect(households.createHousehold(user.id, { ...details, requestId: randomUUID() })).rejects.toThrow("connection lost");
    failure.mockRestore();
    expect(await HouseholdModel.countDocuments({ createdBy: user.id })).toBe(0);
  });

  it("refuses visitors and bad values", async () => {
    const form = { ...details, requestId: randomUUID() };
    expect(await actions.createHousehold(form)).toEqual({ ok: false, error: "Please log in again." });
    actAs(await register());
    expect((await actions.createHousehold({ ...form, name: "  " })).ok).toBe(false);
    expect((await actions.createHousehold({ ...form, timezone: "Mars/Base" })).ok).toBe(false);
  });
});

describe("invitations", () => {
  it("lets the invited person in once, and stores no usable link", async () => {
    const { owner, id } = await newHousehold();
    const guest = await register();
    const token = await invite(owner, id, guest.email.toUpperCase(), "MEMBER");
    expect(JSON.stringify(await InvitationModel.find({ householdId: id }).lean())).not.toContain(token);

    const preview = await households.previewInvitation(token, null);
    expect(preview).toMatchObject({ householdName: details.name, inviterName: "Test Person", role: "MEMBER", isForViewer: false });
    expect(preview!.emailHint).not.toBe(guest.email);
    expect(await households.previewInvitation(token, guest)).toMatchObject({ isForViewer: true });

    actAs(guest);
    const results = await Promise.all([1, 2].map(() => actions.acceptInvitation({ token })));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await membership(id, guest)).toMatchObject({ role: "MEMBER", expiresAt: null });
    expect(await households.previewInvitation(token, guest)).toBeNull();
  });

  it("refuses the wrong account without using up the link", async () => {
    const { owner, id } = await newHousehold();
    const guest = await register();
    const token = await invite(owner, id, guest.email);
    const stranger = await register();
    actAs(stranger);
    expect((await actions.acceptInvitation({ token })).ok).toBe(false);
    expect(await membership(id, stranger)).toBeNull();
    actAs(guest);
    expect((await actions.acceptInvitation({ token })).ok).toBe(true);
  });

  it("stops expired, cancelled and replaced links", async () => {
    const { owner, id } = await newHousehold();
    const guest = await register();
    const accept = async (token: string) => {
      actAs(guest);
      return (await actions.acceptInvitation({ token })).ok;
    };

    const replaced = await invite(owner, id, guest.email);
    const invitationId = String((await InvitationModel.findOne({ householdId: id, status: "PENDING" }).lean())!._id);
    const renewed = data(await actions.renewInvitation(id, { invitationId })).token;
    expect(await accept(replaced)).toBe(false);

    await InvitationModel.updateOne({ householdId: id, status: "PENDING" }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await accept(renewed)).toBe(false);
    expect(await households.previewInvitation(renewed, guest)).toBeNull();

    const cancelled = await invite(owner, id, guest.email);
    const pending = (await InvitationModel.findOne({ householdId: id, status: "PENDING" }).lean())!;
    data(await actions.revokeInvitation(id, { invitationId: String(pending._id) }));
    expect(await accept(cancelled)).toBe(false);
    expect(await membership(id, guest)).toBeNull();
  });

  it("keeps one working link when two are made at once", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    const input = { email: "sitter@example.com", role: "CAREGIVER", accessEndsOn: "" } as const;
    await Promise.all([1, 2, 3].map(() => actions.inviteMember(id, input)));
    expect(await InvitationModel.countDocuments({ householdId: id, status: "PENDING" })).toBe(1);
  });

  it("never grants ownership, and refuses people already inside and past dates", async () => {
    const { owner, id } = await newHousehold();
    const member = await join(owner, id, "MEMBER");
    actAs(owner);
    const base = { email: "x@example.com", role: "MEMBER", accessEndsOn: "" } as const;
    expect((await actions.inviteMember(id, { ...base, role: "OWNER" as never })).ok).toBe(false);
    expect((await actions.inviteMember(id, { ...base, email: member.email })).ok).toBe(false);
    expect((await actions.inviteMember(id, { ...base, accessEndsOn: inDays(-2) })).ok).toBe(false);
  });

  it("dies with the access of the person who made it", async () => {
    const { owner, id } = await newHousehold();
    const admin = await join(owner, id, "FAMILY_ADMIN");
    const guest = await register();
    const token = await invite(admin, id, guest.email, "FAMILY_ADMIN");
    actAs(owner);
    data(await actions.removeMember(id, { memberId: admin.memberId }));
    actAs(guest);
    expect((await actions.acceptInvitation({ token })).ok).toBe(false);
  });
});

describe("who can do what", () => {
  const attempts = (id: string, memberId: string) => ({
    invite: () => actions.inviteMember(id, { email: "new@example.com", role: "VIEWER", accessEndsOn: "" }),
    renew: () => actions.renewInvitation(id, { invitationId: memberId }),
    revoke: () => actions.revokeInvitation(id, { invitationId: memberId }),
    update: () => actions.updateMember(id, { memberId, role: "FAMILY_ADMIN", accessEndsOn: "" }),
    remove: () => actions.removeMember(id, { memberId }),
    settings: () => actions.updateHousehold(id, { ...details, name: "Taken over" }),
    transfer: () => actions.transferOwnership(id, { memberId }),
  });

  it.each(["MEMBER", "CAREGIVER", "VIEWER"] as const)("refuses a %s everything that manages the household", async (role) => {
    const { owner, id } = await newHousehold();
    const person = await join(owner, id, role);
    actAs(person);
    for (const [name, attempt] of Object.entries(attempts(id, person.memberId))) {
      expect(await attempt(), name).toEqual(NO_PERMISSION);
    }
  });

  it("refuses outsiders, visitors and people whose access has ended", async () => {
    const { owner, id } = await newHousehold();
    const sitter = await join(owner, id, "FAMILY_ADMIN", inDays(3));
    const outsider = await newHousehold();
    const all = () => Promise.all([...Object.values(attempts(id, sitter.memberId)).map((attempt) => attempt()), actions.leaveHousehold(id, {})]);

    actAs(outsider.owner);
    expect(new Set((await all()).map((r) => JSON.stringify(r)))).toEqual(new Set([JSON.stringify(NO_ACCESS)]));
    actAs();
    expect((await all()).every((r) => !r.ok && r.error === "Please log in again.")).toBe(true);

    await HouseholdMemberModel.updateOne({ householdId: id, _id: sitter.memberId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    actAs(sitter);
    expect((await all()).every((r) => !r.ok)).toBe(true);
    expect(await households.listHouseholds(sitter)).toEqual([]);
    expect(await findHousehold({ ...sitter, name: "", mustChangePassword: false }, id)).toBeNull();
  });

  it("can't reach another household's member through your own household", async () => {
    const [mine, theirs] = [await newHousehold(), await newHousehold()];
    const target = await join(theirs.owner, theirs.id, "MEMBER");
    actAs(mine.owner);
    const { memberId } = target;
    expect((await actions.removeMember(mine.id, { memberId })).ok).toBe(false);
    expect((await actions.updateMember(mine.id, { memberId, role: "VIEWER", accessEndsOn: "" })).ok).toBe(false);
    expect((await actions.transferOwnership(mine.id, { memberId })).ok).toBe(false);
    expect(await membership(theirs.id, target)).toMatchObject({ role: "MEMBER" });
    expect(await membership(mine.id, mine.owner)).toMatchObject({ role: "OWNER" });
  });

  it("protects the owner, and stops people changing their own access", async () => {
    const { owner, id } = await newHousehold();
    const admin = await join(owner, id, "FAMILY_ADMIN");
    const ownerId = await memberIdOf(id, owner);
    actAs(admin);
    expect((await actions.removeMember(id, { memberId: ownerId })).ok).toBe(false);
    expect((await actions.updateMember(id, { memberId: ownerId, role: "VIEWER", accessEndsOn: "" })).ok).toBe(false);
    expect((await actions.updateMember(id, { memberId: admin.memberId, role: "FAMILY_ADMIN", accessEndsOn: "" })).ok).toBe(false);
    expect(await actions.transferOwnership(id, { memberId: admin.memberId })).toEqual(NO_PERMISSION);
  });
});

describe("members", () => {
  it("shows emails only to people who manage members", async () => {
    const { owner, id } = await newHousehold();
    const viewer = await join(owner, id, "VIEWER");
    const list = async (person: Person) =>
      households.listMembers((await findHousehold({ ...person, name: "", mustChangePassword: false }, id))!);
    expect((await list(owner)).map((member) => member.email)).toEqual([owner.email, viewer.email]);
    expect((await list(viewer)).map((member) => member.email)).toEqual([null, null]);
  });

  it("changes a role and end date, with the last day in the household's timezone", async () => {
    const { owner, id } = await newHousehold();
    const member = await join(owner, id, "MEMBER");
    actAs(owner);
    data(await actions.updateMember(id, { memberId: member.memberId, role: "CAREGIVER", accessEndsOn: "2090-01-31" }));
    expect(await membership(id, member)).toMatchObject({ role: "CAREGIVER", expiresAt: new Date("2090-01-31T18:30:00Z") });
  });

  it("can leave and be invited again, but the owner can't leave", async () => {
    const { owner, id } = await newHousehold();
    const member = await join(owner, id, "MEMBER");
    actAs(member);
    data(await actions.leaveHousehold(id, {}));
    expect(await actions.leaveHousehold(id, {})).toEqual(NO_ACCESS);
    const token = await invite(owner, id, member.email, "VIEWER");
    actAs(member);
    data(await actions.acceptInvitation({ token }));
    actAs(owner);
    expect((await actions.leaveHousehold(id, {})).ok).toBe(false);
    expect(await membership(id, owner)).toMatchObject({ role: "OWNER" });
  });

  it("can be invited again after their access ended", async () => {
    const { owner, id } = await newHousehold();
    const sitter = await join(owner, id, "CAREGIVER", inDays(3));
    await HouseholdMemberModel.updateOne({ householdId: id, _id: sitter.memberId }, { $set: { expiresAt: new Date(0) } });
    const token = await invite(owner, id, sitter.email, "MEMBER");
    actAs(sitter);
    data(await actions.acceptInvitation({ token }));
    expect(await membership(id, sitter)).toMatchObject({ role: "MEMBER", expiresAt: null });
  });

  it("hands over ownership to exactly one person", async () => {
    const { owner, id } = await newHousehold();
    const people = [await join(owner, id, "MEMBER"), await join(owner, id, "CAREGIVER", inDays(3))];
    actAs(owner);
    const results = await Promise.all(people.map(({ memberId }) => actions.transferOwnership(id, { memberId })));
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const owners = await HouseholdMemberModel.find({ householdId: id, role: "OWNER" }).lean();
    expect(owners).toHaveLength(1);
    expect(owners[0].expiresAt).toBeNull();
    expect(await membership(id, owner)).toMatchObject({ role: "FAMILY_ADMIN" });
  });

  it("writes every change to the audit log", async () => {
    const { owner, id } = await newHousehold();
    const member = await join(owner, id, "MEMBER");
    actAs(owner);
    data(await actions.updateHousehold(id, { ...details, name: "New name" }));
    data(await actions.removeMember(id, { memberId: member.memberId }));
    const log = await AuditLogModel.find({ householdId: id }).sort({ _id: 1 }).lean();
    expect(log.map((entry) => entry.action)).toEqual([
      "household.created", "invitation.created", "member.joined", "household.updated", "member.removed",
    ]);
  });
});

describe("household-owned data", () => {
  const schema = new Schema<{ householdId: Types.ObjectId; note: string }>({ note: String });
  schema.plugin(householdOwned);
  const Note = defineModel("TestNote", schema, "testnotes");
  const mine = new Types.ObjectId();
  const theirs = new Types.ObjectId();

  it("refuses every kind of query that doesn't name one household", async () => {
    await Note.create({ householdId: mine, note: "mine" }, { householdId: theirs, note: "theirs" });
    const bad = [{}, { note: "theirs" }, { householdId: undefined }, { householdId: { $ne: mine } }, { $or: [{ householdId: mine }, {}] }];
    for (const filter of bad as object[]) {
      const queries = {
        find: () => Note.find(filter),
        findOne: () => Note.findOne(filter),
        exists: () => Note.exists(filter),
        findById: () => Note.findById(new Types.ObjectId()),
        findOneAndUpdate: () => Note.findOneAndUpdate(filter, { note: "x" }),
        findOneAndReplace: () => Note.findOneAndReplace(filter, { note: "x" }),
        findOneAndDelete: () => Note.findOneAndDelete(filter),
        updateOne: () => Note.updateOne(filter, { note: "x" }),
        updateMany: () => Note.updateMany(filter, { note: "x" }),
        replaceOne: () => Note.replaceOne(filter, { note: "x" }),
        deleteOne: () => Note.deleteOne(filter),
        deleteMany: () => Note.deleteMany(filter),
        countDocuments: () => Note.countDocuments(filter),
        distinct: () => Note.distinct("note", filter),
        aggregate: () => Note.aggregate([{ $match: filter }]),
        estimatedDocumentCount: () => Note.estimatedDocumentCount(),
        bulkWrite: () => Note.bulkWrite([{ deleteMany: { filter } }]),
      };
      for (const [name, query] of Object.entries(queries)) {
        await expect((async () => await query())(), `${name} ${JSON.stringify(filter)}`).rejects.toThrow(/needs a householdId/);
      }
    }
    await expect(Note.create({ note: "homeless" })).rejects.toThrow(/householdId/);
  });

  it("allows scoped queries, and never moves data to another household", async () => {
    expect((await Note.find({ householdId: mine }).lean()).map(({ note }) => note)).toEqual(["mine"]);
    expect(await Note.aggregate([{ $match: { householdId: mine } }])).toHaveLength(1);
    await Note.updateOne({ householdId: mine }, { $set: { householdId: theirs } });
    expect(await Note.countDocuments({ householdId: mine })).toBe(1);
  });
});
