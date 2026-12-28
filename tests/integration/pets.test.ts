import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as adminActions from "@/modules/admin/actions";
import { AppModuleModel } from "@/modules/admin/models";
import * as householdActions from "@/modules/households/actions";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "@/modules/households/models";
import * as households from "@/modules/households/service";
import * as actions from "@/modules/pets/actions";
import { PetGroupModel, PetModel } from "@/modules/pets/models";
import * as pets from "@/modules/pets/service";
import { forgetConfig } from "@/server/access/config";
import { findHousehold } from "@/server/access/household";
import type { ActionResult } from "@/server/action";
import { AuditLogModel } from "@/server/audit";
import { connectDb } from "@/server/db/connection";
import { actAs, register } from "./helpers";

vi.mock("next/headers", async () => {
  const { browser } = await import("./helpers");
  return { headers: async () => browser.headers };
});

type Person = Awaited<ReturnType<typeof register>>;
type Scope = { petScope?: "ALL" | "SELECTED"; petIds?: string[]; groupIds?: string[] };

const NO_PERMISSION = { ok: false, error: "You don't have permission to do that." };
const NO_ACCESS = { ok: false, error: "You no longer have access to this household." };
const PET_GONE = { ok: false, error: "This pet was deleted, or you can no longer see it." };

function data<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

const dog = {
  name: "Milo", species: "dog", breed: "Golden Retriever", sex: "MALE", neutered: "YES",
  birthDate: "2023-08-12", birthDateApproximate: false, microchip: "985-112-004",
  acquiredOn: "2023-10-14", acquiredFrom: "Golden Hearts Rescue", notes: "Loves salmon.",
  attributes: { coat: "Light golden", size: "LARGE" },
} as const;
const school = { name: "Tetra Reef", species: "fish", variety: "Neon tetra", count: 12, notes: "", attributes: { water: "FRESH" } } as const;

async function newHousehold(timezone = "Asia/Kolkata") {
  const owner = await register();
  const details = { name: "The Millers", type: "FAMILY", timezone, currency: "INR" } as const;
  const { id } = await households.createHousehold(owner.id, { ...details, requestId: randomUUID() });
  return { owner, id };
}

async function addPet(by: Person, householdId: string, changes: Partial<Record<keyof typeof dog, unknown>> = {}) {
  actAs(by);
  return data(await actions.createPet(householdId, { ...dog, ...changes, requestId: randomUUID() } as never)).id;
}

async function join(owner: Person, householdId: string, role: "FAMILY_ADMIN" | "MEMBER" | "CAREGIVER" | "VIEWER", scope: Scope = {}) {
  const person = await register();
  actAs(owner);
  const { token } = data(await householdActions.inviteMember(householdId, { email: person.email, role, accessEndsOn: "", ...scope }));
  actAs(person);
  data(await householdActions.acceptInvitation({ token }));
  return person;
}

async function contextOf(person: Person, householdId: string) {
  return (await findHousehold(person, householdId))!;
}

beforeAll(async () => {
  await connectDb();
  await Promise.all([HouseholdModel, HouseholdMemberModel, InvitationModel, PetModel, PetGroupModel, AuditLogModel].map((model) => model.init()));
});
beforeEach(() => actAs());

describe("pet profiles", () => {
  it("adds a dog once however often the form is sent, and shows it", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    const form = { ...dog, requestId: randomUUID() };
    const results = await Promise.all([1, 2, 3].map(() => actions.createPet(id, form)));
    const ids = new Set(results.map((result) => data(result).id));
    expect(ids.size).toBe(1);
    const [petId] = ids;

    const context = await contextOf(owner, id);
    expect(await pets.listPets(context)).toMatchObject([{ id: petId, name: "Milo", species: "dog", status: "ACTIVE" }]);
    expect(await pets.getPet(context, petId)).toMatchObject({
      breed: "Golden Retriever", microchip: "985-112-004", attributes: { coat: "Light golden", size: "LARGE" },
    });
    expect(await AuditLogModel.countDocuments({ action: "pet.created", targetId: petId })).toBe(1);
  });

  it("keeps a school of fish as one group with a count", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    const { id: groupId } = data(await actions.createGroup(id, { ...school, requestId: randomUUID() }));
    data(await actions.updateGroup(id, { ...school, count: 15, groupId }));
    expect(await pets.listGroups(await contextOf(owner, id))).toMatchObject([{ id: groupId, name: "Tetra Reef", count: 15 }]);
    expect((await pets.getGroup(await contextOf(owner, id), groupId))?.attributes).toEqual({ water: "FRESH" });
  });

  it("stores only the species' own details, and drops a birthday guess without a birthday", async () => {
    const { owner, id } = await newHousehold();
    const petId = await addPet(owner, id, { attributes: { coat: "Black", water: "SALT" }, birthDate: "", birthDateApproximate: true });
    const stored = await PetModel.findOne({ householdId: id, _id: petId }).lean();
    expect(stored).toMatchObject({ attributes: { coat: "Black" }, birthDate: null, birthDateApproximate: false });

    actAs(owner);
    data(await actions.updatePet(id, { ...dog, species: "cat", attributes: { coat: "Grey", size: "LARGE", lifestyle: "INDOOR" }, petId }));
    expect((await PetModel.findOne({ householdId: id, _id: petId }).lean())?.attributes).toEqual({ coat: "Grey", lifestyle: "INDOOR" });
  });

  it("refuses dates in the future of the household's own timezone", async () => {
    const { owner, id } = await newHousehold("Pacific/Kiritimati");
    const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    actAs(owner);
    expect(await actions.createPet(id, { ...dog, birthDate: tomorrow, acquiredOn: "", requestId: randomUUID() })).toEqual({
      ok: false, error: "The birthday can't be in the future.",
    });
    expect(await actions.createPet(id, { ...dog, acquiredOn: "2020-01-01", requestId: randomUUID() })).toEqual({
      ok: false, error: "You can't have got them before they were born.",
    });
  });

  it("archives with a reason, restores, and deletes for everyone", async () => {
    const { owner, id } = await newHousehold();
    const petId = await addPet(owner, id);
    actAs(owner);
    data(await actions.archivePet(id, { petId, reason: "PASSED_AWAY" }));
    const context = await contextOf(owner, id);
    expect(await pets.getPet(context, petId)).toMatchObject({ status: "ARCHIVED", archivedReason: "PASSED_AWAY" });
    data(await actions.restorePet(id, { petId }));
    expect(await pets.getPet(context, petId)).toMatchObject({ status: "ACTIVE", archivedReason: null, archivedOn: null });

    data(await actions.deletePet(id, { petId }));
    expect(await pets.getPet(context, petId)).toBeNull();
    expect(await pets.listPets(context)).toEqual([]);
    expect(await actions.updatePet(id, { ...dog, petId })).toEqual(PET_GONE);
    expect(await AuditLogModel.findOne({ action: "pet.deleted", targetId: petId }).lean()).toMatchObject({ details: { name: "Milo" } });
  });
});

describe("who can do what", () => {
  it("lets members add and edit, family admins also delete, and viewers only look", async () => {
    const { owner, id } = await newHousehold();
    const [admin, member, viewer] = [
      await join(owner, id, "FAMILY_ADMIN"), await join(owner, id, "MEMBER"), await join(owner, id, "VIEWER"),
    ];
    const petId = await addPet(member, id);
    actAs(member);
    data(await actions.updatePet(id, { ...dog, name: "Milo II", petId }));
    expect(await actions.deletePet(id, { petId })).toEqual(NO_PERMISSION);

    actAs(viewer);
    expect(await actions.createPet(id, { ...dog, requestId: randomUUID() })).toEqual(NO_PERMISSION);
    expect(await actions.archivePet(id, { petId, reason: "REHOMED" })).toEqual(NO_PERMISSION);
    expect(await pets.listPets(await contextOf(viewer, id))).toHaveLength(1);

    actAs(admin);
    data(await actions.deletePet(id, { petId }));
  });

  it("never reaches another household's pets", async () => {
    const mine = await newHousehold();
    const theirs = await newHousehold();
    const petId = await addPet(theirs.owner, theirs.id);

    actAs(mine.owner);
    expect(await actions.updatePet(theirs.id, { ...dog, petId })).toEqual(NO_ACCESS);
    // Their pet's id sent with my own household finds nothing.
    expect(await actions.updatePet(mine.id, { ...dog, name: "Stolen", petId })).toEqual(PET_GONE);
    expect(await actions.deletePet(mine.id, { petId })).toEqual(PET_GONE);
    expect(await pets.getPet(await contextOf(mine.owner, mine.id), petId)).toBeNull();
    expect((await PetModel.findOne({ householdId: theirs.id, _id: petId }).lean())?.name).toBe("Milo");
    await expect(PetModel.find({ _id: petId }).exec()).rejects.toThrow(/needs a householdId/);
  });

  it("follows the module switches", async () => {
    const superAdmin = await register("SUPER_ADMIN");
    const { owner, id } = await newHousehold();
    try {
      actAs(superAdmin);
      data(await adminActions.saveModule({ key: "pets", state: "INACTIVE", beta: { appRoles: [], emails: "", householdIds: "" } }));
      actAs(owner);
      const unavailable = { ok: false, error: "This part of PetOS isn't available." };
      expect(await actions.createPet(id, { ...dog, requestId: randomUUID() })).toEqual(unavailable);
      // Groups need pets, so they are off too.
      expect(await actions.createGroup(id, { ...school, requestId: randomUUID() })).toEqual(unavailable);
    } finally {
      await AppModuleModel.deleteMany({});
      forgetConfig();
    }
  });
});

describe("choosing which pets someone sees", () => {
  it("shows a caregiver only the pets and groups they were given", async () => {
    const { owner, id } = await newHousehold();
    const [milo, luna] = [await addPet(owner, id), await addPet(owner, id, { name: "Luna", species: "cat", attributes: {} })];
    actAs(owner);
    const { id: reef } = data(await actions.createGroup(id, { ...school, requestId: randomUUID() }));
    data(await actions.createGroup(id, { ...school, name: "Guppies", requestId: randomUUID() }));

    const sitter = await join(owner, id, "CAREGIVER", { petScope: "SELECTED", petIds: [milo], groupIds: [reef] });
    const context = await contextOf(sitter, id);
    expect(context.petScope).toEqual({ all: false, petIds: [milo], groupIds: [reef] });
    expect((await pets.listPets(context)).map((pet) => pet.name)).toEqual(["Milo"]);
    expect((await pets.listGroups(context)).map((group) => group.name)).toEqual(["Tetra Reef"]);
    expect(await pets.getPet(context, luna)).toBeNull();

    const listed = (await households.listMembers(await contextOf(owner, id))).find((member) => member.role === "CAREGIVER");
    expect(listed?.petAccess).toMatchObject({ petScope: "SELECTED", petIds: [milo], names: ["Milo", "Tetra Reef"] });
    const [summary] = await households.listHouseholds(sitter);
    expect(summary.canAddPets).toBe(false);
  });

  it("gives everything back when the role changes to one that can't be limited", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id);
    await addPet(owner, id, { name: "Luna" });
    const viewer = await join(owner, id, "VIEWER", { petScope: "SELECTED", petIds: [milo] });
    const memberId = String((await HouseholdMemberModel.findOne({ householdId: id, userId: viewer.id }).lean())!._id);

    actAs(owner);
    data(await householdActions.updateMember(id, { memberId, role: "MEMBER", accessEndsOn: "", petScope: "SELECTED", petIds: [milo] }));
    expect((await contextOf(viewer, id)).petScope).toEqual({ all: true });
    expect(await pets.listPets(await contextOf(viewer, id))).toHaveLength(2);
    expect(await HouseholdMemberModel.findOne({ householdId: id, userId: viewer.id }).lean()).toMatchObject({ petScope: "ALL", petIds: [] });
  });

  it("refuses pets from another household, and an empty choice", async () => {
    const { owner, id } = await newHousehold();
    const other = await newHousehold();
    const theirs = await addPet(other.owner, other.id);
    actAs(owner);
    const invite = { email: `${randomUUID()}@example.com`, role: "CAREGIVER", accessEndsOn: "", petScope: "SELECTED" } as const;
    expect(await householdActions.inviteMember(id, { ...invite, petIds: [theirs] })).toEqual({
      ok: false, error: "Some of the chosen pets or groups are gone. Reload the page and choose again.",
    });
    expect(await householdActions.inviteMember(id, invite)).toEqual({ ok: false, error: "Choose at least one pet or group" });
  });

  it("keeps someone who sees only some pets from adding pets or giving wider access", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id);
    const sitter = await join(owner, id, "CAREGIVER", { petScope: "SELECTED", petIds: [milo] });
    const context = await contextOf(sitter, id);
    await expect(pets.createPet(context, { ...dog, requestId: randomUUID() } as never)).rejects.toThrow("you can't add new ones");
    await expect(
      households.inviteMember({ ...context, permissions: ["members.manage"] }, {
        email: `${randomUUID()}@example.com`, role: "MEMBER", accessEndsOn: "", petScope: "ALL", petIds: [], groupIds: [],
      }),
    ).rejects.toThrow("choose a caregiver or viewer role");
  });
});

it("deleting a household deletes its pets and groups", async () => {
  const { owner, id } = await newHousehold();
  await addPet(owner, id);
  actAs(owner);
  data(await actions.createGroup(id, { ...school, requestId: randomUUID() }));
  data(await householdActions.deleteHousehold(id, { confirmName: "The Millers" }));
  expect(await PetModel.countDocuments({ householdId: id })).toBe(0);
  expect(await PetGroupModel.countDocuments({ householdId: id })).toBe(0);
});
