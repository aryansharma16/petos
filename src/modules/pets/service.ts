import "server-only";
import type { ClientSession, Types } from "mongoose";
import type { z } from "zod";
import { dateIn } from "@/lib/dates";
import { objectIdSchema } from "@/lib/object-id";
import type { HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit, type AuditAction } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { speciesAttributesSchema, type SpeciesKey } from "@/species/registry";
import { PetGroupModel, PetModel, type Pet, type PetGroup } from "./models";
import type {
  ArchiveReason,
  createGroupSchema,
  createPetSchema,
  groupSchema,
  petSchema,
  updateGroupSchema,
  updatePetSchema,
} from "./schema";
import { groupFilter, petFilter } from "./scope";

const PET_GONE = "This pet was deleted, or you can no longer see it.";
const GROUP_GONE = "This group was deleted, or you can no longer see it.";

// Reading

export type PetSummary = {
  kind: "pet";
  id: string;
  name: string;
  species: string;
  breed: string;
  sex: Pet["sex"];
  birthDate: string | null;
  birthDateApproximate: boolean;
  status: Pet["status"];
  archivedReason: ArchiveReason | null;
};

export type GroupSummary = {
  kind: "group";
  id: string;
  name: string;
  species: string;
  variety: string;
  count: number;
  status: PetGroup["status"];
};

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

function petSummary(pet: Pet): PetSummary {
  const { name, species, breed, sex, birthDate, birthDateApproximate, status, archivedReason } = pet;
  return { kind: "pet", id: String(pet._id), name, species, breed, sex, birthDate, birthDateApproximate, status, archivedReason };
}

function groupSummary(group: PetGroup): GroupSummary {
  const { name, species, variety, count, status } = group;
  return { kind: "group", id: String(group._id), name, species, variety, count, status };
}

/** The pets this person can see, archived ones included. */
export async function listPets(context: HouseholdContext): Promise<PetSummary[]> {
  const pets = await PetModel.find(petFilter(context)).lean<Pet[]>();
  return pets.map(petSummary).sort(byName);
}

export async function listGroups(context: HouseholdContext): Promise<GroupSummary[]> {
  const groups = await PetGroupModel.find(groupFilter(context)).lean<PetGroup[]>();
  return groups.map(groupSummary).sort(byName);
}

const archivedOn = (doc: { archivedAt: Date | null }, timezone: string) => doc.archivedAt && dateIn(doc.archivedAt, timezone);

/** Null when the pet doesn't exist, was deleted, or isn't visible to this person; callers can't tell which. */
export async function getPet(context: HouseholdContext, petId: string) {
  if (!objectIdSchema.safeParse(petId).success) return null;
  const pet = await PetModel.findOne(petFilter(context, { _id: petId })).lean<Pet>();
  if (!pet) return null;
  const { microchip, acquiredOn, acquiredFrom, notes, neutered, attributes } = pet;
  return {
    ...petSummary(pet),
    microchip, acquiredOn, acquiredFrom, notes, neutered,
    attributes: attributes ?? {},
    archivedOn: archivedOn(pet, context.household.timezone),
  };
}

export type PetDetail = NonNullable<Awaited<ReturnType<typeof getPet>>>;

export async function getGroup(context: HouseholdContext, groupId: string) {
  if (!objectIdSchema.safeParse(groupId).success) return null;
  const group = await PetGroupModel.findOne(groupFilter(context, { _id: groupId })).lean<PetGroup>();
  if (!group) return null;
  return {
    ...groupSummary(group),
    notes: group.notes,
    attributes: group.attributes ?? {},
    archivedOn: archivedOn(group, context.household.timezone),
  };
}

export type GroupDetail = NonNullable<Awaited<ReturnType<typeof getGroup>>>;

export type PetChoice = { id: string; name: string; species: string; archived: boolean };

/** What someone who invites or manages members may limit them to: the pets and groups they see themselves. */
export async function petChoices(context: HouseholdContext, { groups = true } = {}) {
  const choice = (item: PetSummary | GroupSummary): PetChoice => ({
    id: item.id, name: item.name, species: item.species, archived: item.status === "ARCHIVED",
  });
  const [pets, petGroups] = await Promise.all([listPets(context), groups ? listGroups(context) : []]);
  return { pets: pets.map(choice), groups: petGroups.map(choice) };
}

export type PetChoices = Awaited<ReturnType<typeof petChoices>>;

/** Refuses ids that aren't pets and groups this person can see, such as ones from another household. */
export async function checkChoices(context: HouseholdContext, petIds: string[], groupIds: string[]) {
  const [pets, groups] = await Promise.all([
    petIds.length ? PetModel.countDocuments(petFilter(context, { _id: { $in: petIds } })) : 0,
    groupIds.length ? PetGroupModel.countDocuments(groupFilter(context, { _id: { $in: groupIds } })) : 0,
  ]);
  if (pets !== petIds.length || groups !== groupIds.length) {
    throw new ActionError("Some of the chosen pets or groups are gone. Reload the page and choose again.");
  }
}

/** Names for the pets and groups someone was limited to, leaving out deleted ones. */
export async function namesOf(householdId: string, ids: { petIds: readonly unknown[]; groupIds: readonly unknown[] }) {
  const all = { all: true } as const;
  const scope = { household: { id: householdId }, petScope: all } as Parameters<typeof petFilter>[0];
  const [pets, groups] = await Promise.all([
    ids.petIds.length ? PetModel.find(petFilter(scope, { _id: { $in: ids.petIds } })).lean<Pet[]>() : [],
    ids.groupIds.length ? PetGroupModel.find(groupFilter(scope, { _id: { $in: ids.groupIds } })).lean<PetGroup[]>() : [],
  ]);
  return [...pets, ...groups].map((item) => item.name).sort((a, b) => a.localeCompare(b));
}

/**
 * Ids of the pets this person sees, archived ones included. Every module that keeps records about
 * pets reads only records of these, so deleted pets and pets outside someone's scope stay hidden.
 */
export async function visiblePetIds(context: HouseholdContext) {
  const pets = await PetModel.find(petFilter(context)).select({ _id: 1 }).lean<{ _id: Types.ObjectId }[]>();
  return pets.map((pet) => String(pet._id));
}

export async function visibleGroupIds(context: HouseholdContext) {
  const groups = await PetGroupModel.find(groupFilter(context)).select({ _id: 1 }).lean<{ _id: Types.ObjectId }[]>();
  return groups.map((group) => String(group._id));
}

/** Refuses a pet this person can't see, before anything is recorded about it. */
export async function requirePet(context: HouseholdContext, petId: string) {
  if (!(await PetModel.countDocuments(petFilter(context, { _id: petId })))) throw new ActionError(PET_GONE);
}

export async function requireGroup(context: HouseholdContext, groupId: string) {
  if (!(await PetGroupModel.countDocuments(groupFilter(context, { _id: groupId })))) throw new ActionError(GROUP_GONE);
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await PetModel.deleteMany({ householdId }, { session });
  await PetGroupModel.deleteMany({ householdId }, { session });
}

// Changing

/** A new pet would be invisible to someone who only sees chosen pets. */
function requireFullScope({ petScope }: HouseholdContext) {
  if (!petScope.all) throw new ActionError("You can only see some of this household's pets, so you can't add new ones.");
}

function cleanAttributes(species: SpeciesKey, attributes: Record<string, string>) {
  return speciesAttributesSchema(species).parse(attributes);
}

function checkDates({ household }: HouseholdContext, { birthDate, acquiredOn }: { birthDate: string; acquiredOn: string }) {
  const today = dateIn(new Date(), household.timezone);
  if (birthDate > today) throw new ActionError("The birthday can't be in the future.");
  if (acquiredOn > today) throw new ActionError("The date you got them can't be in the future.");
  if (birthDate && acquiredOn && acquiredOn < birthDate) throw new ActionError("You can't have got them before they were born.");
}

function petFields(input: z.output<typeof petSchema>) {
  return {
    name: input.name,
    species: input.species,
    breed: input.breed,
    sex: input.sex,
    neutered: input.neutered,
    birthDate: input.birthDate || null,
    birthDateApproximate: Boolean(input.birthDate) && input.birthDateApproximate,
    microchip: input.microchip,
    acquiredOn: input.acquiredOn || null,
    acquiredFrom: input.acquiredFrom,
    notes: input.notes,
    attributes: cleanAttributes(input.species, input.attributes),
  };
}

function groupFields(input: z.output<typeof groupSchema>) {
  return {
    name: input.name,
    species: input.species,
    variety: input.variety,
    count: input.count,
    notes: input.notes,
    attributes: cleanAttributes(input.species, input.attributes),
  };
}

/** Sending the same form again returns the first result, even when both arrive at once. */
async function createOnce(
  find: () => Promise<{ _id: Types.ObjectId } | null>,
  create: (session: ClientSession) => Promise<{ _id: Types.ObjectId }>,
) {
  const existing = await find();
  if (existing) return { id: String(existing._id) };
  try {
    return await inTransaction(async (session) => ({ id: String((await create(session))._id) }));
  } catch (error) {
    const other = (error as { code?: number }).code === 11000 && (await find());
    if (other) return { id: String(other._id) };
    throw error;
  }
}

export async function createPet(context: HouseholdContext, input: z.output<typeof createPetSchema>) {
  requireFullScope(context);
  checkDates(context, input);
  const { user, household } = context;
  const owner = { householdId: household.id, createdBy: user.id, requestId: input.requestId };
  return createOnce(
    () => PetModel.findOne(owner).lean<Pet>(),
    async (session) => {
      const [pet] = await PetModel.create([{ ...petFields(input), ...owner }], { session });
      await audit("pet.created", user.id, pet._id, { householdId: household.id, session });
      return pet;
    },
  );
}

export async function createGroup(context: HouseholdContext, input: z.output<typeof createGroupSchema>) {
  requireFullScope(context);
  const { user, household } = context;
  const owner = { householdId: household.id, createdBy: user.id, requestId: input.requestId };
  return createOnce(
    () => PetGroupModel.findOne(owner).lean<PetGroup>(),
    async (session) => {
      const [group] = await PetGroupModel.create([{ ...groupFields(input), ...owner }], { session });
      await audit("group.created", user.id, group._id, { householdId: household.id, session });
      return group;
    },
  );
}

/** Applies one change to a visible pet or group and records it. */
async function change(
  context: HouseholdContext,
  kind: "pet" | "group",
  id: string,
  set: Record<string, unknown>,
  action: AuditAction,
  details?: (doc: { name: string }) => Record<string, string>,
) {
  const { user, household } = context;
  await inTransaction(async (session) => {
    const options = { session, projection: { name: 1 } };
    const doc =
      kind === "pet"
        ? await PetModel.findOneAndUpdate(petFilter(context, { _id: id }), { $set: set }, options).lean<Pet>()
        : await PetGroupModel.findOneAndUpdate(groupFilter(context, { _id: id }), { $set: set }, options).lean<PetGroup>();
    if (!doc) throw new ActionError(kind === "pet" ? PET_GONE : GROUP_GONE);
    await audit(action, user.id, id, { householdId: household.id, session, details: details?.(doc) });
  });
}

export async function updatePet(context: HouseholdContext, { petId, ...input }: z.output<typeof updatePetSchema>) {
  checkDates(context, input);
  await change(context, "pet", petId, petFields(input), "pet.updated");
}

export async function updateGroup(context: HouseholdContext, { groupId, ...input }: z.output<typeof updateGroupSchema>) {
  await change(context, "group", groupId, groupFields(input), "group.updated");
}

export async function archivePet(context: HouseholdContext, petId: string, reason: ArchiveReason) {
  const set = { status: "ARCHIVED", archivedReason: reason, archivedAt: new Date() };
  await change(context, "pet", petId, set, "pet.archived", () => ({ reason }));
}

export async function restorePet(context: HouseholdContext, petId: string) {
  await change(context, "pet", petId, { status: "ACTIVE", archivedReason: null, archivedAt: null }, "pet.restored");
}

export async function archiveGroup(context: HouseholdContext, groupId: string) {
  await change(context, "group", groupId, { status: "ARCHIVED", archivedAt: new Date() }, "group.archived");
}

export async function restoreGroup(context: HouseholdContext, groupId: string) {
  await change(context, "group", groupId, { status: "ACTIVE", archivedAt: null }, "group.restored");
}

/** Hidden from everyone at once. The audit log keeps the name, because the record is gone from view. */
export async function deletePet(context: HouseholdContext, petId: string) {
  await change(context, "pet", petId, { deletedAt: new Date() }, "pet.deleted", ({ name }) => ({ name }));
}

export async function deleteGroup(context: HouseholdContext, groupId: string) {
  await change(context, "group", groupId, { deletedAt: new Date() }, "group.deleted", ({ name }) => ({ name }));
}
