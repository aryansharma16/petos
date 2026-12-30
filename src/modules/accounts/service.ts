import "server-only";
import { randomInt } from "node:crypto";
import type { Types } from "mongoose";
import { can, type AppPermission, type AppRole } from "@/server/access/permissions";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { getAuth } from "@/server/auth";
import { appearanceSchema, type Appearance } from "@/theme/appearance";
import { PasswordResetRequestModel, UserModel, UserPreferencesModel } from "./models";

const TEMPORARY_PASSWORD_HOURS = 24;
// No 0/O or 1/I/L, because these passwords get read aloud and typed by hand.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

type Actor = { id: string; appRole: AppRole; permissions: AppPermission[] };

export function generateTemporaryPassword() {
  const group = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return [group(), group(), group(), group()].join("-");
}

/** Does nothing for an unknown email. The caller must answer the same either way. */
export async function requestPasswordReset(email: string) {
  const user = await UserModel.findOne({ email }).lean();
  if (!user) return;
  await PasswordResetRequestModel.updateOne(
    { userId: user._id, status: "PENDING" },
    { $setOnInsert: { createdAt: new Date(), handledBy: null, handledAt: null } },
    { upsert: true },
  ).catch((error: { code?: number }) => {
    // Another tab asked at the same moment; one waiting request is enough.
    if (error.code !== 11000) throw error;
  });
}

export async function countPasswordRequests() {
  return PasswordResetRequestModel.countDocuments({ status: "PENDING" });
}

export async function listPasswordRequests(actor: Actor) {
  const requests = await PasswordResetRequestModel.find({ status: "PENDING" })
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();
  const users = await UserModel.find({ _id: { $in: requests.map((r) => r.userId) } }).lean();
  const byId = new Map(users.map((user) => [String(user._id), user]));
  return requests.flatMap((request) => {
    const user = byId.get(String(request.userId));
    if (!user) return [];
    return {
      id: String(request._id),
      name: user.name,
      email: user.email,
      requestedAt: request.createdAt.toISOString(),
      memberSince: user.createdAt.toISOString(),
      canHandle: mayManage(actor, user),
    };
  });
}

/** Nobody handles their own request, and only a SUPER_ADMIN handles staff accounts. */
function mayManage(actor: Actor, target: { _id: Types.ObjectId; appRole: AppRole }) {
  return (
    can(actor, "users.issueTemporaryPassword") &&
    String(target._id) !== actor.id &&
    (actor.appRole === "SUPER_ADMIN" || target.appRole === "USER")
  );
}

async function claimRequest(actor: Actor, requestId: string, status: "DONE" | "DISMISSED") {
  const request = await PasswordResetRequestModel.findOne({ _id: requestId, status: "PENDING" }).lean();
  const user = request && (await UserModel.findById(request.userId).lean());
  if (!user) throw new ActionError("This request was already handled.");
  if (!mayManage(actor, user)) throw new ActionError("You can't handle this person's request.");

  // Matching on PENDING again lets only one of two simultaneous clicks through.
  const claimed = await PasswordResetRequestModel.updateOne(
    { _id: requestId, status: "PENDING" },
    { $set: { status, handledBy: actor.id, handledAt: new Date() } },
  );
  if (!claimed.modifiedCount) throw new ActionError("This request was already handled.");
  return user;
}

export async function issueTemporaryPassword(actor: Actor, requestId: string) {
  const user = await claimRequest(actor, requestId, "DONE");
  try {
    const password = await setTemporaryPassword(user._id);
    await audit("user.temporaryPasswordIssued", actor.id, user._id);
    return { name: user.name, email: user.email, password, validHours: TEMPORARY_PASSWORD_HOURS };
  } catch (error) {
    await PasswordResetRequestModel.updateOne(
      { _id: requestId },
      { $set: { status: "PENDING", handledBy: null, handledAt: null } },
    );
    throw error;
  }
}

export async function dismissPasswordRequest(actor: Actor, requestId: string) {
  const user = await claimRequest(actor, requestId, "DISMISSED");
  await audit("user.passwordRequestDismissed", actor.id, user._id);
}

/** Also ends every session. The change is forced first, so a failure part-way stays safe. */
async function setTemporaryPassword(userId: Types.ObjectId) {
  const { internalAdapter, password: hasher } = await (await getAuth()).$context;
  const password = generateTemporaryPassword();
  const hash = await hasher.hash(password);
  const expiresAt = new Date(Date.now() + TEMPORARY_PASSWORD_HOURS * 60 * 60 * 1000);
  await UserModel.updateOne(
    { _id: userId },
    { $set: { mustChangePassword: true, tempPasswordExpiresAt: expiresAt } },
  );
  await internalAdapter.updatePassword(String(userId), hash);
  await internalAdapter.deleteUserSessions(String(userId));
  return password;
}

/** Ends every session, including this one, so the person logs in with the new password. */
export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const { internalAdapter, password: hasher } = await (await getAuth()).$context;
  const account = await internalAdapter.findCredentialAccount(userId);
  if (!account?.password || !(await hasher.verify({ hash: account.password, password: currentPassword }))) {
    throw new ActionError("Your current password isn't right.");
  }
  await internalAdapter.updatePassword(userId, await hasher.hash(newPassword));
  await UserModel.updateOne(
    { _id: userId },
    { $set: { mustChangePassword: false, tempPasswordExpiresAt: null } },
  );
  await internalAdapter.deleteUserSessions(userId);
  // A reset the person no longer needs shouldn't wait in the admin's list.
  await PasswordResetRequestModel.updateMany(
    { userId, status: "PENDING" },
    { $set: { status: "DISMISSED", handledAt: new Date() } },
  );
  await audit("user.passwordChanged", userId, userId);
}

export async function updateProfile(userId: string, name: string) {
  await UserModel.updateOne({ _id: userId }, { $set: { name } });
}

export async function saveAppearance(userId: string, appearance: Appearance) {
  await UserPreferencesModel.updateOne({ userId }, { $set: { appearance } }, { upsert: true });
}

export async function getSavedAppearance(userId: string): Promise<Appearance | null> {
  const preferences = await UserPreferencesModel.findOne({ userId }).lean();
  const saved = appearanceSchema.safeParse(preferences?.appearance);
  return saved.success ? saved.data : null;
}

/** For the setup script only. Creates the account, or resets and promotes an existing one. */
export async function createSuperAdmin(email: string, name: string) {
  const { internalAdapter, password: hasher } = await (await getAuth()).$context;
  let userId = (await UserModel.findOne({ email }).lean())?._id;
  const existed = Boolean(userId);
  if (!userId) {
    const created = await internalAdapter.createUser({ email, name, emailVerified: false }, { method: "email-password" });
    await internalAdapter.linkAccount({
      userId: created.id,
      accountId: created.id,
      providerId: "credential",
      password: await hasher.hash(generateTemporaryPassword()),
    });
    userId = (await UserModel.findOne({ email }).orFail().lean())._id;
  }
  const password = await setTemporaryPassword(userId);
  await UserModel.updateOne({ _id: userId }, { $set: { appRole: "SUPER_ADMIN", status: "ACTIVE" } });
  await audit("user.superAdminCreated", null, userId);
  return { existed, password, validHours: TEMPORARY_PASSWORD_HOURS };
}

/** Display names by user id, for "given by" and "done by" lines. Deleted accounts read "Someone". */
export async function namesOfUsers(ids: readonly unknown[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.map(String))];
  if (unique.length === 0) return new Map();
  const users = await UserModel.find({ _id: { $in: unique } }).select({ name: 1 }).lean();
  const names = new Map(users.map((user) => [String(user._id), user.name as string]));
  return new Map(unique.map((id) => [id, names.get(id) ?? "Someone"]));
}
