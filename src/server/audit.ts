import "server-only";
import { Schema, type ClientSession, type Types } from "mongoose";
import { defineModel } from "./db/model";

const KEEP_DAYS = 180;

export type AuditAction =
  | "user.temporaryPasswordIssued"
  | "user.passwordRequestDismissed"
  | "user.passwordChanged"
  | "user.superAdminCreated"
  | "household.created"
  | "household.updated"
  | "household.ownershipTransferred"
  | "invitation.created"
  | "invitation.revoked"
  | "member.joined"
  | "member.updated"
  | "member.removed"
  | "member.left";

type AuditLog = {
  /** Null when a script did it. */
  actorId: Types.ObjectId | null;
  action: AuditAction;
  targetId: Types.ObjectId;
  /** Set when it happened inside a household. */
  householdId?: Types.ObjectId;
  createdAt: Date;
};

const schema = new Schema<AuditLog>({
  actorId: { type: Schema.Types.ObjectId, default: null },
  action: { type: String, required: true },
  targetId: { type: Schema.Types.ObjectId, required: true },
  householdId: Schema.Types.ObjectId,
  createdAt: { type: Date, default: Date.now, expires: KEEP_DAYS * 24 * 60 * 60 },
});

export const AuditLogModel = defineModel("AuditLog", schema, "auditlogs");

/** Never pass passwords or tokens here. */
export async function audit(
  action: AuditAction,
  actorId: Types.ObjectId | string | null,
  targetId: Types.ObjectId | string,
  { householdId, session }: { householdId?: Types.ObjectId | string; session?: ClientSession } = {},
) {
  await AuditLogModel.create([{ action, actorId, targetId, householdId }], { session });
}
