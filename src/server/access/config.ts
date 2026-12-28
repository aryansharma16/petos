import "server-only";
import {
  AppModuleModel,
  AppSettingsModel,
  FeatureFlagModel,
  RolePermissionModel,
} from "@/modules/admin/models";
import { connectDb } from "@/server/db/connection";
import { isFlagKey, isModuleKey } from "./modules";
import { DEFAULT_CONFIG, type PlatformConfig } from "./resolve";

/**
 * Platform settings change rarely and are read on every request, so each server keeps them for
 * a few seconds. Saving in the admin panel clears this server's copy at once; other servers
 * catch up within `KEEP_MS`. Sessions, roles and memberships are never kept like this.
 */
const KEEP_MS = 10_000;

const store = globalThis as typeof globalThis & {
  petosConfig?: { loadedAt: number; value: Promise<PlatformConfig> };
};

async function load(): Promise<PlatformConfig> {
  await connectDb();
  const [modules, flags, roles, settings] = await Promise.all([
    AppModuleModel.find().lean(),
    FeatureFlagModel.find().lean(),
    RolePermissionModel.find().lean(),
    AppSettingsModel.findById("platform").lean(),
  ]);
  const config: PlatformConfig = structuredClone(DEFAULT_CONFIG);
  for (const { _id, state, previousState, beta } of modules) {
    if (isModuleKey(_id)) config.modules[_id] = { state, previousState, beta };
  }
  for (const { _id, defaultOn, allow, block } of flags) {
    if (isFlagKey(_id)) config.flags[_id] = { defaultOn, allow, block };
  }
  for (const { _id, grant, revoke } of roles) config.roles[_id] = { grant, revoke };
  if (settings) config.registration = settings.registration;
  return config;
}

export function getConfig(): Promise<PlatformConfig> {
  const cached = store.petosConfig;
  if (cached && Date.now() - cached.loadedAt < KEEP_MS) return cached.value;
  const value = load().catch((error: unknown) => {
    store.petosConfig = undefined; // Don't keep a failure.
    throw error;
  });
  store.petosConfig = { loadedAt: Date.now(), value };
  return value;
}

/** Call after saving any platform setting. */
export function forgetConfig() {
  store.petosConfig = undefined;
}
