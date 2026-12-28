import "server-only";
import { Schema, type Types } from "mongoose";
import { MODULE_STATES, REGISTRATION_MODES, type ModuleState, type RegistrationMode } from "@/server/access/modules";
import { APP_ROLES, type AppRole } from "@/server/access/permissions";
import { defineModel } from "@/server/db/model";

/**
 * Platform settings changed in the admin panel. Each collection holds only what was changed;
 * anything missing falls back to the defaults in code. People and households are stored as
 * id strings, because the access checks compare strings.
 */

type Audience = { appRoles: AppRole[]; userIds: string[]; householdIds: string[] };

const audience = {
  appRoles: { type: [{ type: String, enum: APP_ROLES }], default: [] },
  userIds: { type: [String], default: [] },
  householdIds: { type: [String], default: [] },
};

const changed = {
  updatedBy: { type: Schema.Types.ObjectId, required: true },
  updatedAt: { type: Date, default: Date.now },
};

type AppModule = {
  /** The module key, such as "pets". */
  _id: string;
  state: ModuleState;
  /** What the Enabled switch restores after turning the module off. */
  previousState: ModuleState | null;
  beta: Audience;
  updatedBy: Types.ObjectId;
  updatedAt: Date;
};

export const AppModuleModel = defineModel(
  "AppModule",
  new Schema<AppModule>({
    _id: String,
    state: { type: String, enum: MODULE_STATES, required: true },
    previousState: { type: String, enum: [...MODULE_STATES, null], default: null },
    beta: { type: audience, default: () => ({}) },
    ...changed,
  }),
  "appmodules",
);

type FeatureFlag = {
  _id: string;
  defaultOn: boolean;
  allow: Audience;
  block: { userIds: string[]; householdIds: string[] };
  updatedBy: Types.ObjectId;
  updatedAt: Date;
};

export const FeatureFlagModel = defineModel(
  "FeatureFlag",
  new Schema<FeatureFlag>({
    _id: String,
    defaultOn: { type: Boolean, required: true },
    allow: { type: audience, default: () => ({}) },
    block: {
      type: { userIds: { type: [String], default: [] }, householdIds: { type: [String], default: [] } },
      default: () => ({}),
    },
    ...changed,
  }),
  "featureflags",
);

type RolePermission = {
  /** "app:ADMIN" or "household:MEMBER". */
  _id: string;
  grant: string[];
  revoke: string[];
  updatedBy: Types.ObjectId;
  updatedAt: Date;
};

export const RolePermissionModel = defineModel(
  "RolePermission",
  new Schema<RolePermission>({
    _id: String,
    grant: { type: [String], default: [] },
    revoke: { type: [String], default: [] },
    ...changed,
  }),
  "rolepermissions",
);

type AppSettings = {
  /** Always "platform": there is one settings document. */
  _id: string;
  registration: RegistrationMode;
  updatedBy: Types.ObjectId;
  updatedAt: Date;
};

export const AppSettingsModel = defineModel(
  "AppSettings",
  new Schema<AppSettings>({
    _id: String,
    registration: { type: String, enum: Object.keys(REGISTRATION_MODES), required: true },
    ...changed,
  }),
  "appsettings",
);

type Theme = {
  _id: Types.ObjectId;
  name: string;
  seeds: { primary: string; secondary: string; tertiary: string };
  createdBy: Types.ObjectId;
  createdAt: Date;
};

const themeSchema = new Schema<Theme>(
  {
    name: { type: String, required: true },
    seeds: {
      primary: { type: String, required: true },
      secondary: { type: String, required: true },
      tertiary: { type: String, required: true },
    },
    createdBy: { type: Schema.Types.ObjectId, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
themeSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

/** Themes that admins publish next to the built-in presets. */
export const ThemeModel = defineModel("Theme", themeSchema, "themes");
