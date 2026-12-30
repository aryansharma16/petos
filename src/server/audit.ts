import "server-only";
import { Schema, Types, type ClientSession } from "mongoose";
import { defineModel } from "./db/model";

const KEEP_DAYS = 180;

export const AUDIT_ACTIONS = {
  "user.temporaryPasswordIssued": "Issued a temporary password",
  "user.passwordRequestDismissed": "Dismissed a password request",
  "user.passwordChanged": "Changed their password",
  "user.superAdminCreated": "Super admin set up by the setup command",
  "user.suspended": "Suspended an account",
  "user.restored": "Restored an account",
  "user.roleChanged": "Changed an account's role",
  "household.created": "Created a household",
  "household.updated": "Changed household details",
  "household.ownershipTransferred": "Handed over a household",
  "household.suspended": "Suspended a household",
  "household.restored": "Restored a household",
  "household.deleted": "Deleted a household",
  "invitation.created": "Created an invitation",
  "invitation.revoked": "Cancelled an invitation",
  "member.joined": "Joined a household",
  "member.updated": "Changed a member's access",
  "member.removed": "Removed a member",
  "member.left": "Left a household",
  "pet.created": "Added a pet",
  "pet.updated": "Changed a pet's profile",
  "pet.archived": "Archived a pet",
  "pet.restored": "Restored a pet",
  "pet.deleted": "Deleted a pet",
  "group.created": "Added a pet group",
  "group.updated": "Changed a pet group",
  "group.archived": "Archived a pet group",
  "group.restored": "Restored a pet group",
  "health.created": "Added a health entry",
  "health.updated": "Changed a health entry",
  "health.deleted": "Deleted a health entry",
  "reminder.created": "Added a reminder",
  "reminder.updated": "Changed a reminder",
  "reminder.deleted": "Deleted a reminder",
  "food.created": "Added a food",
  "food.updated": "Changed a food",
  "food.restocked": "Restocked a food",
  "food.deleted": "Deleted a food",
  "feedingPlan.created": "Added a feeding plan",
  "feedingPlan.updated": "Changed a feeding plan",
  "feedingPlan.deleted": "Deleted a feeding plan",
  "expense.created": "Added an expense",
  "expense.updated": "Changed an expense",
  "expense.deleted": "Deleted an expense",
  "habitat.created": "Added a habitat",
  "habitat.updated": "Changed a habitat",
  "habitat.deleted": "Deleted a habitat",
  "vet.created": "Added a vet",
  "vet.updated": "Changed a vet",
  "vet.deleted": "Deleted a vet",
  "paper.created": "Added an insurance or travel paper",
  "paper.updated": "Changed an insurance or travel paper",
  "paper.deleted": "Deleted an insurance or travel paper",
  "foundPage.updated": "Changed a pet's found page",
  "foundPage.newLink": "Made a new found-page link",
  "group.deleted": "Deleted a pet group",
  "module.updated": "Changed a module",
  "flag.updated": "Changed a feature flag",
  "permissions.updated": "Changed role permissions",
  "theme.published": "Published a theme",
  "theme.removed": "Removed a theme",
  "settings.updated": "Changed platform settings",
} as const;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

type AuditLog = {
  _id: Types.ObjectId;
  /** Null when a script did it. */
  actorId: Types.ObjectId | null;
  action: AuditAction;
  /** A person, household, invitation or theme. */
  targetId?: Types.ObjectId;
  /** A setting without an id, such as a module key. */
  targetKey?: string;
  /** Set when it happened inside a household. */
  householdId?: Types.ObjectId;
  /** Short facts such as the old and new state. Never secrets. */
  details?: Record<string, string>;
  createdAt: Date;
};

const schema = new Schema<AuditLog>({
  actorId: { type: Schema.Types.ObjectId, default: null },
  action: { type: String, required: true },
  targetId: Schema.Types.ObjectId,
  targetKey: String,
  householdId: Schema.Types.ObjectId,
  details: { type: Map, of: String },
  createdAt: { type: Date, default: Date.now, expires: KEEP_DAYS * 24 * 60 * 60 },
});
schema.index({ action: 1, createdAt: -1 });

export const AuditLogModel = defineModel("AuditLog", schema, "auditlogs");

/** Never pass passwords or tokens here. */
export async function audit(
  action: AuditAction,
  actorId: Types.ObjectId | string | null,
  target: Types.ObjectId | string,
  {
    householdId,
    session,
    details,
  }: { householdId?: Types.ObjectId | string; session?: ClientSession; details?: Record<string, string> } = {},
) {
  const isId = target instanceof Types.ObjectId || /^[0-9a-f]{24}$/i.test(target);
  const where = isId ? { targetId: target } : { targetKey: target };
  await AuditLogModel.create([{ action, actorId, ...where, householdId, details }], { session });
}
