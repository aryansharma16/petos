import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { HABITAT_TYPES, TASKS, type HabitatType, type ReadingKey, type Task } from "./schema";

/** A tank, enclosure or cage, and who lives in it. */
export type Habitat = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  name: string;
  type: HabitatType;
  size: string;
  petIds: Types.ObjectId[];
  groupIds: Types.ObjectId[];
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const habitatSchema = new Schema<Habitat>(
  {
    name: { type: String, required: true },
    type: { type: String, enum: Object.keys(HABITAT_TYPES), required: true },
    size: { type: String, default: "" },
    petIds: { type: [Schema.Types.ObjectId], default: [] },
    groupIds: { type: [Schema.Types.ObjectId], default: [] },
    notes: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
habitatSchema.plugin(householdOwned);
habitatSchema.index({ householdId: 1, name: 1 });

export const HabitatModel = defineModel("Habitat", habitatSchema, "habitats");

/** A reading (temperature, water values) or a maintenance job. */
export type HabitatLog = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  habitatId: Types.ObjectId;
  kind: "READING" | "MAINTENANCE";
  date: string;
  time: string;
  values: Partial<Record<ReadingKey, number>>;
  task: Task | null;
  notes: string;
  loggedBy: Types.ObjectId;
  createdAt: Date;
};

const logSchema = new Schema<HabitatLog>(
  {
    habitatId: { type: Schema.Types.ObjectId, required: true },
    kind: { type: String, enum: ["READING", "MAINTENANCE"], required: true },
    date: { type: String, required: true },
    time: { type: String, default: "" },
    values: { type: Schema.Types.Mixed, default: {} },
    task: { type: String, enum: [...Object.keys(TASKS), null], default: null },
    notes: { type: String, default: "" },
    loggedBy: { type: Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, minimize: false },
);
logSchema.plugin(householdOwned);
logSchema.index({ householdId: 1, habitatId: 1, date: -1 });

export const HabitatLogModel = defineModel("HabitatLog", logSchema, "habitatlogs");
