import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { FREQUENCIES, RECORD_TYPES, type Frequency, type RecordType } from "./schema";

/** Shared by every health entry. Each one belongs to one pet. */
type Common = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  petId: Types.ObjectId;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const common = {
  petId: { type: Schema.Types.ObjectId, required: true },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
};

function define<T>(name: string, collection: string, fields: Record<string, unknown>, indexes: Record<string, 1 | -1>[]) {
  const schema = new Schema<T>({ ...common, ...fields }, { timestamps: true });
  schema.plugin(householdOwned);
  for (const index of indexes) schema.index({ householdId: 1, ...index });
  return defineModel<T>(name, schema, collection);
}

export type Vaccination = Common & {
  vaccine: string;
  /** The name in lower case, so doses of one vaccine group together. */
  vaccineKey: string;
  givenOn: string;
  nextDueOn: string | null;
  clinic: string;
  vet: string;
  notes: string;
};

export const VaccinationModel = define<Vaccination>(
  "Vaccination",
  "vaccinations",
  {
    vaccine: { type: String, required: true },
    vaccineKey: { type: String, required: true },
    givenOn: { type: String, required: true },
    nextDueOn: { type: String, default: null },
    clinic: { type: String, default: "" },
    vet: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  [{ petId: 1, vaccineKey: 1, givenOn: -1 }, { nextDueOn: 1 }],
);

export type VetVisit = Common & {
  date: string;
  reason: string;
  clinic: string;
  vet: string;
  outcome: string;
  /** Whole minor units in `currency`, or null when not recorded. */
  costMinor: number | null;
  currency: string;
};

export const VetVisitModel = define<VetVisit>(
  "VetVisit",
  "vetvisits",
  {
    date: { type: String, required: true },
    reason: { type: String, required: true },
    clinic: { type: String, default: "" },
    vet: { type: String, default: "" },
    outcome: { type: String, default: "" },
    costMinor: { type: Number, default: null },
    currency: { type: String, required: true },
  },
  [{ petId: 1, date: -1 }, { date: -1 }],
);

export type Medication = Common & {
  name: string;
  dose: string;
  frequency: Frequency;
  instructions: string;
  startOn: string;
  endOn: string | null;
};

export const MedicationModel = define<Medication>(
  "Medication",
  "medications",
  {
    name: { type: String, required: true },
    dose: { type: String, default: "" },
    frequency: { type: String, enum: Object.keys(FREQUENCIES), required: true },
    instructions: { type: String, default: "" },
    startOn: { type: String, required: true },
    endOn: { type: String, default: null },
  },
  [{ petId: 1, startOn: -1 }],
);

/** One dose given. */
export type MedicationLog = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  medicationId: Types.ObjectId;
  petId: Types.ObjectId;
  givenAt: Date;
  /** The date in the household's timezone when it was given, for counting today's doses. */
  givenOn: string;
  givenBy: Types.ObjectId;
};

const logSchema = new Schema<MedicationLog>({
  medicationId: { type: Schema.Types.ObjectId, required: true },
  petId: { type: Schema.Types.ObjectId, required: true },
  givenAt: { type: Date, required: true },
  givenOn: { type: String, required: true },
  givenBy: { type: Schema.Types.ObjectId, required: true },
});
logSchema.plugin(householdOwned);
logSchema.index({ householdId: 1, medicationId: 1, givenAt: -1 });

export const MedicationLogModel = defineModel("MedicationLog", logSchema, "medicationlogs");

export type HealthRecord = Common & {
  type: RecordType;
  date: string;
  title: string;
  details: string;
};

export const HealthRecordModel = define<HealthRecord>(
  "HealthRecord",
  "healthrecords",
  {
    type: { type: String, enum: Object.keys(RECORD_TYPES), required: true },
    date: { type: String, required: true },
    title: { type: String, required: true },
    details: { type: String, default: "" },
  },
  [{ petId: 1, type: 1, date: -1 }],
);

/** Measurements over time. Only weight for now, in whole grams. */
export type HealthMetric = Common & {
  type: "WEIGHT";
  value: number;
  measuredOn: string;
};

export const HealthMetricModel = define<HealthMetric>(
  "HealthMetric",
  "healthmetrics",
  {
    type: { type: String, enum: ["WEIGHT"], required: true },
    value: { type: Number, required: true, min: 1 },
    measuredOn: { type: String, required: true },
  },
  [{ petId: 1, type: 1, measuredOn: -1 }],
);
