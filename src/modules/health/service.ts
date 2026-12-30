import "server-only";
import type { ClientSession, Model, Types } from "mongoose";
import { addDays, dateIn } from "@/lib/dates";
import { toMinor } from "@/lib/money";
import { namesOfUsers } from "@/modules/accounts/service";
import { listPets, requirePet, type PetSummary } from "@/modules/pets/service";
import { hasPermission, type HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { medicationState, vaccineKey, vaccineStatuses, type MedicationState, type VaccineStatus } from "./logic";
import {
  HealthMetricModel,
  HealthRecordModel,
  MedicationLogModel,
  MedicationModel,
  VaccinationModel,
  VetVisitModel,
  type HealthMetric,
  type HealthRecord,
  type Medication,
  type MedicationLog,
  type Vaccination,
  type VetVisit,
} from "./models";
import { toGrams, type HealthKind, type SaveHealthInput } from "./schema";

const GONE = "This entry was deleted, or you can no longer see it.";
/** Lists on the health pages show this many of the latest entries. */
const LATEST = 100;
/** A second "given" for the same medication this soon is almost always a double tap. */
const REPEAT_GIVE_MS = 2 * 60 * 1000;

// One model per kind; their fields differ, so they are handled as loosely typed here and checked by fieldsOf().
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyModel = Model<any>;
const MODELS: Record<HealthKind, AnyModel> = {
  vaccination: VaccinationModel,
  visit: VetVisitModel,
  medication: MedicationModel,
  record: HealthRecordModel,
  weight: HealthMetricModel,
};

const today = ({ household }: HouseholdContext) => dateIn(new Date(), household.timezone);
const id = (doc: { _id: Types.ObjectId }) => String(doc._id);

// Reading

export type VaccinationItem = {
  id: string; petId: string; vaccine: string; givenOn: string; nextDueOn: string | null;
  clinic: string; vet: string; notes: string; status: VaccineStatus;
};
export type VisitItem = {
  id: string; petId: string; date: string; reason: string; clinic: string; vet: string; outcome: string;
  /** Null when not recorded, or when this person can't see costs. */
  costMinor: number | null; currency: string;
};
export type MedicationItem = {
  id: string; petId: string; name: string; dose: string; frequency: Medication["frequency"];
  instructions: string; startOn: string; endOn: string | null;
  state: MedicationState;
  lastGiven: { at: string; by: string } | null;
};
export type RecordItem = { id: string; petId: string; type: HealthRecord["type"]; date: string; title: string; details: string };
export type WeightItem = { id: string; petId: string; grams: number; measuredOn: string };

export type HealthData = Awaited<ReturnType<typeof loadHealth>>;

/**
 * Everything on the health pages, for the pets this person sees, or for one of them. Records of
 * deleted pets and of pets outside someone's scope are never read.
 */
export async function loadHealth(context: HouseholdContext, { petId }: { petId?: string } = {}) {
  const pets = await listPets(context);
  const shown = petId ? pets.filter((pet) => pet.id === petId) : pets;
  const filter = { householdId: context.household.id, petId: { $in: shown.map((pet) => pet.id) } };
  const day = today(context);
  const [vaccinations, visits, medications, records, weights] = await Promise.all([
    VaccinationModel.find(filter).sort({ givenOn: -1 }).lean<Vaccination[]>(),
    VetVisitModel.find(filter).sort({ date: -1, _id: -1 }).limit(LATEST).lean<VetVisit[]>(),
    MedicationModel.find(filter).sort({ startOn: -1 }).lean<Medication[]>(),
    HealthRecordModel.find(filter).sort({ date: -1, _id: -1 }).limit(LATEST).lean<HealthRecord[]>(),
    HealthMetricModel.find({ ...filter, type: "WEIGHT" }).sort({ measuredOn: 1 }).lean<HealthMetric[]>(),
  ]);
  const showCosts = hasPermission(context, "expenses.manage");

  return {
    pets,
    today: day,
    showCosts,
    vaccinations: vaccineStatuses(
      vaccinations.map((dose): Omit<VaccinationItem, "status"> => ({
        id: id(dose), petId: String(dose.petId), vaccine: dose.vaccine, givenOn: dose.givenOn,
        nextDueOn: dose.nextDueOn, clinic: dose.clinic, vet: dose.vet, notes: dose.notes,
      })),
      day,
    ),
    visits: visits.map((visit): VisitItem => ({
      id: id(visit), petId: String(visit.petId), date: visit.date, reason: visit.reason, clinic: visit.clinic,
      vet: visit.vet, outcome: visit.outcome, costMinor: showCosts ? visit.costMinor : null, currency: visit.currency,
    })),
    medications: await withLogs(context, medications, day),
    records: records.map((record): RecordItem => ({
      id: id(record), petId: String(record.petId), type: record.type, date: record.date, title: record.title, details: record.details,
    })),
    weights: weights.map((weight): WeightItem => ({
      id: id(weight), petId: String(weight.petId), grams: weight.value, measuredOn: weight.measuredOn,
    })),
  };
}

/** Adds whether each medication is due today and who gave the last dose. */
async function withLogs(context: HouseholdContext, medications: Medication[], day: string): Promise<MedicationItem[]> {
  if (medications.length === 0) return [];
  // Long enough to find the last monthly dose.
  const since = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
  const logs = await MedicationLogModel.find({
    householdId: context.household.id,
    medicationId: { $in: medications.map((medication) => medication._id) },
    givenAt: { $gte: since },
  })
    .sort({ givenAt: -1 })
    .lean<MedicationLog[]>();
  const names = await namesOfUsers(logs.map((log) => log.givenBy));
  return medications.map((medication) => {
    const own = logs.filter((log) => String(log.medicationId) === id(medication));
    const last = own[0];
    const state = medicationState(
      medication,
      { lastGivenOn: last?.givenOn ?? null, givenToday: own.filter((log) => log.givenOn === day).length },
      day,
    );
    return {
      id: id(medication), petId: String(medication.petId), name: medication.name, dose: medication.dose,
      frequency: medication.frequency, instructions: medication.instructions, startOn: medication.startOn,
      endOn: medication.endOn, state,
      lastGiven: last ? { at: last.givenAt.toISOString(), by: names.get(String(last.givenBy)) ?? "Someone" } : null,
    };
  });
}

export type DueVaccination = { id: string; petId: string; petName: string; vaccine: string; dueOn: string; status: VaccineStatus };

/** The latest dose of each vaccine whose booster is due by `until`, for active pets. Reminders show these. */
export function dueVaccinations(health: Pick<HealthData, "pets" | "vaccinations">, until: string): DueVaccination[] {
  const pets = new Map(health.pets.filter((pet) => pet.status === "ACTIVE").map((pet) => [pet.id, pet]));
  return health.vaccinations
    .filter((dose) => (dose.status === "OVERDUE" || dose.status === "DUE_SOON" || dose.status === "CURRENT") && pets.has(dose.petId))
    .filter((dose) => dose.nextDueOn! <= until)
    .map((dose) => ({
      id: dose.id, petId: dose.petId, petName: pets.get(dose.petId)!.name, vaccine: dose.vaccine,
      dueOn: dose.nextDueOn!, status: dose.status,
    }))
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
}

/** Medications to give today, for active pets. */
export function dueMedications(health: Pick<HealthData, "pets" | "medications">) {
  const pets = new Map(health.pets.filter((pet) => pet.status === "ACTIVE").map((pet) => [pet.id, pet]));
  return health.medications
    .filter((medication) => medication.state.active && medication.state.due && pets.has(medication.petId))
    .map((medication) => ({ ...medication, petName: pets.get(medication.petId)!.name }));
}

export type PetHealthSummary = {
  nextVaccination: VaccinationItem | null;
  activeMedications: MedicationItem[];
  weights: WeightItem[];
  allergies: RecordItem[];
};

/** The health card on a pet's profile. */
export async function petHealthSummary(context: HouseholdContext, pet: Pick<PetSummary, "id">): Promise<PetHealthSummary> {
  const health = await loadHealth(context, { petId: pet.id });
  const upcoming = health.vaccinations
    .filter((dose) => dose.nextDueOn && dose.status !== "REPLACED" && dose.status !== "NO_BOOSTER")
    .sort((a, b) => a.nextDueOn!.localeCompare(b.nextDueOn!));
  return {
    nextVaccination: upcoming[0] ?? null,
    activeMedications: health.medications.filter((medication) => medication.state.active),
    weights: health.weights,
    allergies: health.records.filter((record) => record.type === "ALLERGY"),
  };
}

// Changing

function notFuture(date: string, day: string, what: string) {
  if (date > day) throw new ActionError(`${what} can't be in the future.`);
}

/** The stored fields for one entry, after the checks that need the household's day and currency. */
function fieldsOf(context: HouseholdContext, input: SaveHealthInput) {
  const day = today(context);
  const petId = input.petId;
  switch (input.kind) {
    case "vaccination":
      notFuture(input.givenOn, day, "The date it was given");
      return {
        petId, vaccine: input.vaccine, vaccineKey: vaccineKey(input.vaccine), givenOn: input.givenOn,
        nextDueOn: input.nextDueOn || null, clinic: input.clinic, vet: input.vet, notes: input.notes,
      };
    case "visit": {
      notFuture(input.date, day, "The visit date");
      const { currency } = context.household;
      const costMinor = input.cost ? toMinor(input.cost, currency) : null;
      if (input.cost && costMinor === null) throw new ActionError(`Enter the cost in ${currency}, like 1200 or 1200.50.`);
      return { petId, date: input.date, reason: input.reason, clinic: input.clinic, vet: input.vet, outcome: input.outcome, costMinor, currency };
    }
    case "medication":
      return {
        petId, name: input.name, dose: input.dose, frequency: input.frequency, instructions: input.instructions,
        startOn: input.startOn, endOn: input.endOn || null,
      };
    case "record":
      notFuture(input.date, day, "The date");
      return { petId, type: input.type, date: input.date, title: input.title, details: input.details };
    case "weight":
      notFuture(input.measuredOn, day, "The date it was measured");
      return { petId, type: "WEIGHT", value: toGrams(input.weight, input.unit), measuredOn: input.measuredOn };
  }
}

/** Adds an entry, or changes one when `id` is given. The pet must be one this person sees. */
export async function saveHealthItem(context: HouseholdContext, input: SaveHealthInput) {
  const { user, household } = context;
  await requirePet(context, input.petId);
  const fields = fieldsOf(context, input);
  const model = MODELS[input.kind];
  const details = { kind: input.kind };
  if (input.kind === "visit" && !hasPermission(context, "expenses.manage")) {
    // Someone who can't see costs mustn't erase the one already recorded.
    delete (fields as { costMinor?: unknown }).costMinor;
  }

  return inTransaction(async (session) => {
    if (input.id) {
      const existing = await model.findOne({ householdId: household.id, _id: input.id }, null, { session }).lean<{ petId: Types.ObjectId }>();
      if (!existing) throw new ActionError(GONE);
      await requirePet(context, String(existing.petId));
      await model.updateOne({ householdId: household.id, _id: input.id }, { $set: fields }, { session });
      await audit("health.updated", user.id, input.id, { householdId: household.id, session, details });
      return { id: input.id };
    }
    const [created] = await model.create([{ ...fields, householdId: household.id, createdBy: user.id }], { session });
    const newId = String(created._id);
    await audit("health.created", user.id, newId, { householdId: household.id, session, details });
    return { id: newId };
  });
}

export async function deleteHealthItem(context: HouseholdContext, kind: HealthKind, itemId: string) {
  const { user, household } = context;
  const model = MODELS[kind];
  const existing = await model.findOne({ householdId: household.id, _id: itemId }).lean<{ petId: Types.ObjectId }>();
  if (!existing) throw new ActionError(GONE);
  await requirePet(context, String(existing.petId));
  await inTransaction(async (session) => {
    await model.deleteOne({ householdId: household.id, _id: itemId }, { session });
    if (kind === "medication") await MedicationLogModel.deleteMany({ householdId: household.id, medicationId: itemId }, { session });
    await audit("health.deleted", user.id, itemId, { householdId: household.id, session, details: { kind } });
  });
}

/** Records one dose as given now. */
export async function giveMedication(context: HouseholdContext, medicationId: string) {
  const { user, household } = context;
  const medication = await MedicationModel.findOne({ householdId: household.id, _id: medicationId }).lean<Medication>();
  if (!medication) throw new ActionError(GONE);
  await requirePet(context, String(medication.petId));
  const day = today(context);
  if (medication.startOn > day || (medication.endOn && medication.endOn < day)) {
    throw new ActionError("This medication isn't being taken today.");
  }
  const now = new Date();
  const recent = await MedicationLogModel.exists({
    householdId: household.id, medicationId, givenAt: { $gt: new Date(now.getTime() - REPEAT_GIVE_MS) },
  });
  if (recent) throw new ActionError("This dose was marked as given a moment ago.");
  await MedicationLogModel.create({
    householdId: household.id, medicationId, petId: medication.petId, givenAt: now, givenOn: day, givenBy: user.id,
  });
}

/** Vet spending in one calendar year, in minor units of each currency used. */
export function spendIn(visits: VisitItem[], year: string) {
  const totals = new Map<string, number>();
  for (const visit of visits) {
    if (visit.costMinor !== null && visit.date.startsWith(year)) {
      totals.set(visit.currency, (totals.get(visit.currency) ?? 0) + visit.costMinor);
    }
  }
  return [...totals].map(([currency, minor]) => ({ currency, minor }));
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  for (const model of [VaccinationModel, VetVisitModel, MedicationModel, MedicationLogModel, HealthRecordModel, HealthMetricModel]) {
    await (model as AnyModel).deleteMany({ householdId }, { session });
  }
}

export const DUE_WINDOW_DAYS = 30;
export const dueUntil = (day: string) => addDays(day, DUE_WINDOW_DAYS);
