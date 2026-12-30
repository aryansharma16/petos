import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";

/**
 * A pet's public "found" page, opened from the QR code on its tag. The token is kept as it is
 * (not hashed) because the owner prints the QR again from it; it only ever reveals what the
 * owner chose here.
 */
export type FoundPage = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  petId: Types.ObjectId;
  token: string;
  enabled: boolean;
  contactName: string;
  contactPhone: string;
  message: string;
  medicalNote: string;
  showBreed: boolean;
  showMicrochip: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const text = { type: String, default: "" };
const schema = new Schema<FoundPage>(
  {
    petId: { type: Schema.Types.ObjectId, required: true },
    token: { type: String, required: true },
    enabled: { type: Boolean, default: false },
    contactName: text, contactPhone: text, message: text, medicalNote: text,
    showBreed: { type: Boolean, default: false },
    showMicrochip: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
schema.plugin(householdOwned);
schema.index({ householdId: 1, petId: 1 }, { unique: true });
schema.index({ token: 1 }, { unique: true });

export const FoundPageModel = defineModel("FoundPage", schema, "foundpages");
