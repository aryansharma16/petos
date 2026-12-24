import "server-only";
import { Schema, type Types } from "mongoose";
import { defineModel } from "./db/model";

const KEEP_DAYS = 180;

export type AuditAction =
  | "user.temporaryPasswordIssued"
  | "user.passwordRequestDismissed"
  | "user.passwordChanged"
  | "user.superAdminCreated";

type AuditLog = {
  /** Null when a script did it. */
  actorId: Types.ObjectId | null;
  action: AuditAction;
  targetId: Types.ObjectId;
  createdAt: Date;
};

const schema = new Schema<AuditLog>({
  actorId: { type: Schema.Types.ObjectId, default: null },
  action: { type: String, required: true },
  targetId: { type: Schema.Types.ObjectId, required: true },
  createdAt: { type: Date, default: Date.now, expires: KEEP_DAYS * 24 * 60 * 60 },
});

export const AuditLogModel = defineModel("AuditLog", schema, "auditlogs");

/** Never pass passwords or tokens here. */
export async function audit(
  action: AuditAction,
  actorId: Types.ObjectId | string | null,
  targetId: Types.ObjectId | string,
) {
  await AuditLogModel.create({ action, actorId, targetId });
}
