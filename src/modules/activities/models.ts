import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { ACTIVITY_TYPES, type ActivityType } from "./schema";

export type Activity = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  petId: Types.ObjectId | null;
  groupId: Types.ObjectId | null;
  type: ActivityType;
  /** When it happened, in the household's timezone. */
  date: string;
  time: string;
  minutes: number | null;
  /** Whole metres, for walks. */
  distanceM: number | null;
  notes: string;
  loggedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<Activity>(
  {
    petId: { type: Schema.Types.ObjectId, default: null },
    groupId: { type: Schema.Types.ObjectId, default: null },
    type: { type: String, enum: Object.keys(ACTIVITY_TYPES), required: true },
    date: { type: String, required: true },
    time: { type: String, default: "" },
    minutes: { type: Number, default: null },
    distanceM: { type: Number, default: null },
    notes: { type: String, default: "" },
    loggedBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
schema.plugin(householdOwned);
schema.index({ householdId: 1, date: -1 });

export const ActivityModel = defineModel("Activity", schema, "activities");
