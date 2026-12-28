import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { ARCHIVE_REASONS, NEUTERED, PET_STATUSES, SEXES, type ArchiveReason, type Neutered, type PetStatus, type Sex } from "./schema";

/** Shared by pets and groups. */
type Common = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  name: string;
  /** A key from src/species/registry.ts. */
  species: string;
  /** The species' own details, checked by the registry before saving. */
  attributes: Record<string, string>;
  notes: string;
  status: PetStatus;
  archivedAt: Date | null;
  createdBy: Types.ObjectId;
  /** Made once per form, so sending the same form twice creates one pet. */
  requestId: string;
  /** Deleted pets stay hidden here; every query asks for `deletedAt: null`. */
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const common = {
  name: { type: String, required: true },
  species: { type: String, required: true },
  attributes: { type: Schema.Types.Mixed, default: {} },
  notes: { type: String, default: "" },
  status: { type: String, enum: PET_STATUSES, default: "ACTIVE" as const },
  archivedAt: { type: Date, default: null },
  createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  requestId: { type: String, required: true, immutable: true },
  deletedAt: { type: Date, default: null },
};

export type Pet = Common & {
  breed: string;
  sex: Sex;
  neutered: Neutered;
  /** YYYY-MM-DD, or null when not known. */
  birthDate: string | null;
  birthDateApproximate: boolean;
  microchip: string;
  acquiredOn: string | null;
  acquiredFrom: string;
  archivedReason: ArchiveReason | null;
};

const petSchema = new Schema<Pet>(
  {
    ...common,
    breed: { type: String, default: "" },
    sex: { type: String, enum: Object.keys(SEXES), default: "UNKNOWN" },
    neutered: { type: String, enum: Object.keys(NEUTERED), default: "UNKNOWN" },
    birthDate: { type: String, default: null },
    birthDateApproximate: { type: Boolean, default: false },
    microchip: { type: String, default: "" },
    acquiredOn: { type: String, default: null },
    acquiredFrom: { type: String, default: "" },
    archivedReason: { type: String, enum: [...Object.keys(ARCHIVE_REASONS), null], default: null },
  },
  { timestamps: true, minimize: false },
);
petSchema.plugin(householdOwned);
petSchema.index({ householdId: 1, status: 1, name: 1 });
petSchema.index({ householdId: 1, species: 1 });
petSchema.index({ householdId: 1, createdBy: 1, requestId: 1 }, { unique: true });

export const PetModel = defineModel("Pet", petSchema, "pets");

/** Animals kept and cared for together, such as a school of fish. */
export type PetGroup = Common & {
  variety: string;
  count: number;
};

const groupSchema = new Schema<PetGroup>(
  {
    ...common,
    variety: { type: String, default: "" },
    count: { type: Number, required: true, min: 1 },
  },
  { timestamps: true, minimize: false },
);
groupSchema.plugin(householdOwned);
groupSchema.index({ householdId: 1, status: 1, name: 1 });
groupSchema.index({ householdId: 1, createdBy: 1, requestId: 1 }, { unique: true });

export const PetGroupModel = defineModel("PetGroup", groupSchema, "petgroups");
