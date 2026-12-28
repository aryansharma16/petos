import "server-only";
import { Schema, type Types } from "mongoose";
import { HOUSEHOLD_ROLES, type HouseholdRole } from "@/server/access/permissions";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { HOUSEHOLD_TYPES, PET_SCOPES, type HouseholdType, type PetScopeChoice } from "./schema";

const DAY = 24 * 60 * 60;

const scopeFields = {
  petScope: { type: String, enum: PET_SCOPES, default: "ALL" as const },
  petIds: { type: [Schema.Types.ObjectId], default: [] },
  groupIds: { type: [Schema.Types.ObjectId], default: [] },
};

type Household = {
  _id: Types.ObjectId;
  name: string;
  type: HouseholdType;
  timezone: string;
  currency: string;
  createdBy: Types.ObjectId;
  /** Made once per form, so sending the same form twice creates one household. */
  requestId: string;
  /** Set by platform admins. Members of a suspended household can't open it. Missing means active. */
  status: HouseholdStatus;
  createdAt: Date;
};

export type HouseholdStatus = "ACTIVE" | "SUSPENDED";

const householdSchema = new Schema<Household>(
  {
    name: { type: String, required: true },
    type: { type: String, enum: HOUSEHOLD_TYPES, required: true },
    timezone: { type: String, required: true },
    currency: { type: String, required: true },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" },
    createdBy: { type: Schema.Types.ObjectId, required: true },
    requestId: { type: String, required: true },
  },
  { timestamps: true },
);
householdSchema.index({ createdBy: 1, requestId: 1 }, { unique: true });

export const HouseholdModel = defineModel("Household", householdSchema, "households");

type HouseholdMember = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  userId: Types.ObjectId;
  role: HouseholdRole;
  /** When access stops by itself. Null means it doesn't. */
  expiresAt: Date | null;
  /** Caregivers and viewers can be limited to chosen pets and groups. Missing means all of them. */
  petScope: PetScopeChoice;
  petIds: Types.ObjectId[];
  groupIds: Types.ObjectId[];
  createdAt: Date;
};

const memberSchema = new Schema<HouseholdMember>(
  {
    userId: { type: Schema.Types.ObjectId, required: true, immutable: true },
    role: { type: String, enum: HOUSEHOLD_ROLES, required: true },
    expiresAt: { type: Date, default: null },
    ...scopeFields,
  },
  { timestamps: true },
);
memberSchema.plugin(householdOwned);
memberSchema.index({ householdId: 1, userId: 1 }, { unique: true });
memberSchema.index({ userId: 1 });
// The database itself guarantees that a household never has two owners.
memberSchema.index({ householdId: 1 }, { unique: true, partialFilterExpression: { role: "OWNER" } });

export const HouseholdMemberModel = defineModel("HouseholdMember", memberSchema, "householdmembers");

type Invitation = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  email: string;
  role: HouseholdRole;
  /** When the new member's access will stop, or null. */
  accessExpiresAt: Date | null;
  /** Caregivers and viewers can be limited to chosen pets and groups. Missing means all of them. */
  petScope: PetScopeChoice;
  petIds: Types.ObjectId[];
  groupIds: Types.ObjectId[];
  /** The link's secret is never stored, only this. */
  tokenHash: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED";
  invitedBy: Types.ObjectId;
  /** When the link stops working. */
  expiresAt: Date;
  createdAt: Date;
};

const invitationSchema = new Schema<Invitation>(
  {
    email: { type: String, required: true },
    role: { type: String, enum: HOUSEHOLD_ROLES.filter((role) => role !== "OWNER"), required: true },
    accessExpiresAt: { type: Date, default: null },
    ...scopeFields,
    tokenHash: { type: String, required: true, unique: true },
    status: { type: String, enum: ["PENDING", "ACCEPTED", "REVOKED"], default: "PENDING" },
    invitedBy: { type: Schema.Types.ObjectId, required: true },
    // Old invitations hold email addresses, so they are deleted a month after they expire.
    expiresAt: { type: Date, required: true, expires: 30 * DAY },
  },
  { timestamps: true },
);
invitationSchema.plugin(householdOwned);
// One working link per person and household.
invitationSchema.index(
  { householdId: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } },
);

export const InvitationModel = defineModel("Invitation", invitationSchema, "invitations");
