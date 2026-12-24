import "server-only";
import { Schema, type Types } from "mongoose";
import { APP_ROLES, type AppRole } from "@/server/access/permissions";
import { defineModel } from "@/server/db/model";
import type { Appearance } from "@/theme/appearance";

export type UserStatus = "ACTIVE" | "SUSPENDED";

type User = {
  _id: Types.ObjectId;
  name: string;
  email: string;
  appRole: AppRole;
  status: UserStatus;
  mustChangePassword: boolean;
  tempPasswordExpiresAt: Date | null;
  createdAt: Date;
};

/** Better Auth creates these documents and their indexes; this model reads and updates them. */
export const UserModel = defineModel(
  "User",
  new Schema<User>(
    {
      name: String,
      email: String,
      appRole: { type: String, enum: APP_ROLES },
      status: { type: String, enum: ["ACTIVE", "SUSPENDED"] },
      mustChangePassword: Boolean,
      tempPasswordExpiresAt: Date,
      createdAt: Date,
    },
    { autoIndex: false, autoCreate: false },
  ),
  "users",
);

type PasswordResetRequest = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  status: "PENDING" | "DONE" | "DISMISSED";
  handledBy: Types.ObjectId | null;
  handledAt: Date | null;
  createdAt: Date;
};

const requestSchema = new Schema<PasswordResetRequest>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    status: { type: String, enum: ["PENDING", "DONE", "DISMISSED"], default: "PENDING" },
    handledBy: { type: Schema.Types.ObjectId, default: null },
    handledAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
requestSchema.index({ status: 1, createdAt: 1 });
// One waiting request per person, however often they ask.
requestSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { status: "PENDING" } });

export const PasswordResetRequestModel = defineModel(
  "PasswordResetRequest",
  requestSchema,
  "passwordresetrequests",
);

type UserPreferences = { userId: Types.ObjectId; appearance: Appearance };

export const UserPreferencesModel = defineModel(
  "UserPreferences",
  new Schema<UserPreferences>({
    userId: { type: Schema.Types.ObjectId, required: true, unique: true },
    appearance: {
      mode: String,
      theme: String,
      seeds: { primary: String, secondary: String, tertiary: String },
    },
  }),
  "userpreferences",
);
