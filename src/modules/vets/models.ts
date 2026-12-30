import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";

/** A vet or clinic the household uses. Contacts only: no pets or medical details. */
export type Vet = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  name: string;
  clinic: string;
  phone: string;
  emergencyPhone: string;
  email: string;
  address: string;
  website: string;
  hours: string;
  /** Open around the clock for emergencies. */
  emergency: boolean;
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const text = { type: String, default: "" };
const schema = new Schema<Vet>(
  {
    name: { type: String, required: true },
    clinic: text, phone: text, emergencyPhone: text, email: text, address: text, website: text, hours: text, notes: text,
    emergency: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
schema.plugin(householdOwned);
schema.index({ householdId: 1, name: 1 });

export const VetModel = defineModel("Vet", schema, "vets");
