import "server-only";
import type { ClientSession, Types } from "mongoose";
import type { z } from "zod";
import { dateIn } from "@/lib/dates";
import { namesOfUsers } from "@/modules/accounts/service";
import { checkChoices, listGroups, listPets } from "@/modules/pets/service";
import { hasPermission, moduleAccessIn, type HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { HabitatLogModel, HabitatModel, type Habitat, type HabitatLog } from "./models";
import { READINGS, type HabitatType, type ReadingKey, type SaveHabitatInput, type saveLogSchema, type Task } from "./schema";

const GONE = "This habitat was deleted, or you can no longer see it.";
/** Each habitat shows its latest entries. */
const LOGS_SHOWN = 10;

async function subjects(context: HouseholdContext) {
  const groupsOpen = moduleAccessIn(context, "groups") === "open";
  const [pets, groups] = await Promise.all([listPets(context), groupsOpen ? listGroups(context) : []]);
  return new Map<string, { name: string; active: boolean }>([
    ...pets.map((pet) => [`pet:${pet.id}`, { name: pet.name, active: pet.status === "ACTIVE" }] as const),
    ...groups.map((group) => [`group:${group.id}`, { name: group.name, active: group.status === "ACTIVE" }] as const),
  ]);
}

const residentsOf = (habitat: Pick<Habitat, "petIds" | "groupIds">) => [
  ...habitat.petIds.map((id) => `pet:${id}`),
  ...habitat.groupIds.map((id) => `group:${id}`),
];

/** Everyone who sees every pet sees every habitat; others see habitats where one of their pets lives. */
async function visibleHabitats(context: HouseholdContext, seen: Map<string, unknown>) {
  const habitats = await HabitatModel.find({ householdId: context.household.id }).sort({ name: 1 }).lean<Habitat[]>();
  return context.petScope.all ? habitats : habitats.filter((habitat) => residentsOf(habitat).some((key) => seen.has(key)));
}

export type LogItem = {
  id: string; kind: HabitatLog["kind"]; date: string; time: string;
  values: Partial<Record<ReadingKey, number>>; task: Task | null; notes: string; loggedBy: string; canDelete: boolean;
};
export type HabitatItem = {
  id: string; name: string; type: HabitatType; size: string; notes: string;
  residents: { key: string; name: string }[];
  latestReading: LogItem | null;
  lastMaintenance: LogItem | null;
  logs: LogItem[];
};

export async function loadHabitats(context: HouseholdContext) {
  const seen = await subjects(context);
  const habitats = await visibleHabitats(context, seen);
  const logs = await HabitatLogModel.find({ householdId: context.household.id, habitatId: { $in: habitats.map((h) => h._id) } })
    .sort({ date: -1, time: -1, _id: -1 })
    .limit(habitats.length * 50)
    .lean<HabitatLog[]>();
  const people = await namesOfUsers(logs.map((log) => log.loggedBy));
  const editor = hasPermission(context, "pets.edit");
  const item = (log: HabitatLog): LogItem => ({
    id: String(log._id), kind: log.kind, date: log.date, time: log.time, values: log.values ?? {}, task: log.task,
    notes: log.notes, loggedBy: people.get(String(log.loggedBy)) ?? "Someone",
    canDelete: editor || String(log.loggedBy) === context.user.id,
  });

  const items: HabitatItem[] = habitats.map((habitat) => {
    const own = logs.filter((log) => String(log.habitatId) === String(habitat._id)).map(item);
    return {
      id: String(habitat._id), name: habitat.name, type: habitat.type, size: habitat.size, notes: habitat.notes,
      residents: residentsOf(habitat).flatMap((key) => {
        const subject = seen.get(key);
        return subject ? [{ key, name: subject.name }] : [];
      }),
      latestReading: own.find((log) => log.kind === "READING") ?? null,
      lastMaintenance: own.find((log) => log.kind === "MAINTENANCE") ?? null,
      logs: own.slice(0, LOGS_SHOWN),
    };
  });

  return {
    today: dateIn(new Date(), context.household.timezone),
    habitats: items,
    choices: [...seen].filter(([, subject]) => subject.active).map(([key, subject]) => ({ value: key, label: subject.name })),
  };
}

export type HabitatData = Awaited<ReturnType<typeof loadHabitats>>;

/** "24.5 °C • pH 7.0". */
export function describeReading(values: LogItem["values"]) {
  return (Object.keys(READINGS) as ReadingKey[])
    .filter((key) => values[key] !== undefined && values[key] !== null)
    .map((key) => (key === "ph" ? `pH ${values[key]}` : `${READINGS[key].label} ${values[key]}${READINGS[key].unit ? ` ${READINGS[key].unit}` : ""}`))
    .join(" • ");
}

/** Habitats belong to the household, like the food inventory: only people who see every pet change them. */
function requireFullScope({ petScope }: HouseholdContext) {
  if (!petScope.all) throw new ActionError("You can only see some of this household's pets, so you can't change habitats.");
}

export async function saveHabitat(context: HouseholdContext, input: SaveHabitatInput) {
  requireFullScope(context);
  const { user, household } = context;
  const residents = [...new Set(input.residents)];
  const petIds = residents.filter((key) => key.startsWith("pet:")).map((key) => key.slice(4));
  const groupIds = residents.filter((key) => key.startsWith("group:")).map((key) => key.slice(6));
  await checkChoices(context, petIds, groupIds);
  const fields = { name: input.name, type: input.type, size: input.size, notes: input.notes, petIds, groupIds };
  return inTransaction(async (session) => {
    if (input.id) {
      const { matchedCount } = await HabitatModel.updateOne({ householdId: household.id, _id: input.id }, { $set: fields }, { session });
      if (!matchedCount) throw new ActionError(GONE);
      await audit("habitat.updated", user.id, input.id, { householdId: household.id, session });
      return { id: input.id };
    }
    const [habitat] = await HabitatModel.create([{ ...fields, householdId: household.id, createdBy: user.id }], { session });
    await audit("habitat.created", user.id, habitat._id, { householdId: household.id, session });
    return { id: String(habitat._id) };
  });
}

export async function deleteHabitat(context: HouseholdContext, id: string) {
  requireFullScope(context);
  const { user, household } = context;
  await inTransaction(async (session) => {
    const { deletedCount } = await HabitatModel.deleteOne({ householdId: household.id, _id: id }, { session });
    if (!deletedCount) throw new ActionError(GONE);
    await HabitatLogModel.deleteMany({ householdId: household.id, habitatId: id }, { session });
    await audit("habitat.deleted", user.id, id, { householdId: household.id, session });
  });
}

async function requireHabitat(context: HouseholdContext, id: string | Types.ObjectId) {
  const habitats = await visibleHabitats(context, await subjects(context));
  const habitat = habitats.find((h) => String(h._id) === String(id));
  if (!habitat) throw new ActionError(GONE);
  return habitat;
}

export async function saveLog(context: HouseholdContext, input: z.output<typeof saveLogSchema>) {
  const { user, household } = context;
  const habitat = await requireHabitat(context, input.habitatId);
  const today = dateIn(new Date(), household.timezone);
  const base = { householdId: household.id, habitatId: habitat._id, kind: input.kind, loggedBy: user.id };
  if (input.kind === "READING") {
    const { date, time, notes } = input.reading;
    if (date > today) throw new ActionError("The date can't be in the future.");
    const values = Object.fromEntries(
      (Object.keys(READINGS) as ReadingKey[]).filter((key) => input.reading[key]).map((key) => [key, Number(input.reading[key])]),
    );
    const log = await HabitatLogModel.create({ ...base, date, time, values, notes });
    return { id: String(log._id) };
  }
  const { date, task, notes } = input.maintenance;
  if (date > today) throw new ActionError("The date can't be in the future.");
  const log = await HabitatLogModel.create({ ...base, date, task, notes });
  return { id: String(log._id) };
}

export async function deleteLog(context: HouseholdContext, id: string) {
  const log = await HabitatLogModel.findOne({ householdId: context.household.id, _id: id }).lean<HabitatLog>();
  if (!log) throw new ActionError("This entry was deleted, or you can no longer see it.");
  await requireHabitat(context, log.habitatId);
  if (String(log.loggedBy) !== context.user.id && !hasPermission(context, "pets.edit")) {
    throw new ActionError("Only the person who logged it can delete it.");
  }
  await HabitatLogModel.deleteOne({ householdId: context.household.id, _id: id });
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await HabitatLogModel.deleteMany({ householdId }, { session });
  await HabitatModel.deleteMany({ householdId }, { session });
}
