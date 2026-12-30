import "server-only";
import { Schema, type Types } from "mongoose";
import { REPEATS, type Repeat } from "@/lib/repeat";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";

export type Reminder = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  title: string;
  notes: string;
  /** The next date it is due, as YYYY-MM-DD in the household's timezone. */
  dueOn: string;
  /** "HH:MM", or "" for any time that day. */
  time: string;
  repeat: Repeat;
  /** The first due date. Repeats are counted from it, so monthly ones keep their day. */
  anchorOn: string;
  petId: Types.ObjectId | null;
  groupId: Types.ObjectId | null;
  assigneeId: Types.ObjectId | null;
  status: "OPEN" | "DONE";
  lastDoneAt: Date | null;
  lastDoneBy: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<Reminder>(
  {
    title: { type: String, required: true },
    notes: { type: String, default: "" },
    dueOn: { type: String, required: true },
    time: { type: String, default: "" },
    repeat: { type: String, enum: Object.keys(REPEATS), default: "NONE" },
    anchorOn: { type: String, required: true },
    petId: { type: Schema.Types.ObjectId, default: null },
    groupId: { type: Schema.Types.ObjectId, default: null },
    assigneeId: { type: Schema.Types.ObjectId, default: null },
    status: { type: String, enum: ["OPEN", "DONE"], default: "OPEN" },
    lastDoneAt: { type: Date, default: null },
    lastDoneBy: { type: Schema.Types.ObjectId, default: null },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
schema.plugin(householdOwned);
schema.index({ householdId: 1, status: 1, dueOn: 1 });

export const ReminderModel = defineModel("Reminder", schema, "reminders");
