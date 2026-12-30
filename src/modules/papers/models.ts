import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { PAPER_KINDS, PREMIUM_EVERY, TRAVEL_TYPES, type PaperKind, type PremiumEvery, type TravelType } from "./logic";

/** An insurance policy or a travel paper for one pet. The files themselves come with Documents. */
export type Paper = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  petId: Types.ObjectId;
  kind: PaperKind;
  /** Insurance only. */
  provider: string;
  plan: string;
  premiumMinor: number | null;
  currency: string;
  premiumEvery: PremiumEvery | null;
  phone: string;
  /** Travel papers only. */
  travelType: TravelType | null;
  issuer: string;
  /** Policy or document number. */
  reference: string;
  startsOn: string | null;
  endsOn: string | null;
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const text = { type: String, default: "" };
const schema = new Schema<Paper>(
  {
    petId: { type: Schema.Types.ObjectId, required: true },
    kind: { type: String, enum: Object.keys(PAPER_KINDS), required: true },
    provider: text, plan: text, phone: text, issuer: text, reference: text, notes: text, currency: text,
    premiumMinor: { type: Number, default: null, min: 0 },
    premiumEvery: { type: String, enum: [...Object.keys(PREMIUM_EVERY), null], default: null },
    travelType: { type: String, enum: [...Object.keys(TRAVEL_TYPES), null], default: null },
    startsOn: { type: String, default: null },
    endsOn: { type: String, default: null },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
schema.plugin(householdOwned);
schema.index({ householdId: 1, petId: 1, kind: 1 });

export const PaperModel = defineModel("Paper", schema, "petpapers");
