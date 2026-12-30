import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import * as adminActions from "@/modules/admin/actions";
import { AppModuleModel, AppSettingsModel, FeatureFlagModel, RolePermissionModel, ThemeModel } from "@/modules/admin/models";
import * as admin from "@/modules/admin/service";
import { UserModel } from "@/modules/accounts/models";
import * as householdActions from "@/modules/households/actions";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "@/modules/households/models";
import * as households from "@/modules/households/service";
import { forgetConfig } from "@/server/access/config";
import { findHousehold } from "@/server/access/household";
import { defaultAppPermissions, defaultHouseholdPermissions } from "@/server/access/permissions";
import { householdAction, MAINTENANCE_MESSAGE, type ActionResult } from "@/server/action";
import { AuditLogModel } from "@/server/audit";
import { createSuperAdmin } from "@/modules/accounts/service";
import { connectDb } from "@/server/db/connection";
import { actAs, call, register } from "./helpers";

vi.mock("next/headers", async () => {
  const { browser } = await import("./helpers");
  return { headers: async () => browser.headers };
});

type Person = Awaited<ReturnType<typeof register>>;

const NO_PERMISSION = { ok: false, error: "You don't have permission to do that." };
const UNAVAILABLE = { ok: false, error: "This part of PetOS isn't available." };

function data<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

/** Stands in for an unbuilt module's action, which any member may use. */
const petAction = householdAction({
  module: "reminders",
  schema: z.object({}),
  permission: null,
  handler: async () => "done",
});

const audience = { appRoles: [], emails: "", householdIds: "" };

async function setModule(by: Person, key: "reminders" | "health", state: string, beta = audience) {
  actAs(by);
  return adminActions.saveModule({ key, state: state as "ACTIVE", beta });
}

async function newHousehold(owner?: Person) {
  const person = owner ?? (await register());
  const details = { name: `Home ${randomUUID().slice(0, 6)}`, type: "FAMILY", timezone: "UTC", currency: "INR" } as const;
  const { id } = await households.createHousehold(person.id, { ...details, requestId: randomUUID() });
  return { owner: person, id, name: details.name };
}

async function join(owner: Person, householdId: string, role: "FAMILY_ADMIN" | "MEMBER" | "VIEWER") {
  const person = await register();
  actAs(owner);
  const { token } = data(await householdActions.inviteMember(householdId, { email: person.email, role, accessEndsOn: "" }));
  actAs(person);
  data(await householdActions.acceptInvitation({ token }));
  return person;
}

let superAdmin: Person;

beforeAll(async () => {
  await connectDb();
  await Promise.all([HouseholdModel, HouseholdMemberModel, InvitationModel, AuditLogModel, ThemeModel].map((model) => model.init()));
  superAdmin = await register("SUPER_ADMIN");
});

beforeEach(async () => {
  await Promise.all([
    AppModuleModel.deleteMany({}),
    FeatureFlagModel.deleteMany({}),
    RolePermissionModel.deleteMany({}),
    AppSettingsModel.deleteMany({}),
  ]);
  forgetConfig();
  actAs();
});

describe("modules", () => {
  it("turning a module off blocks its actions, for super admins too", async () => {
    const { owner, id } = await newHousehold();
    data(await setModule(superAdmin, "reminders", "DEV_ONLY"));
    actAs(owner);
    expect(await petAction(id, {})).toEqual(UNAVAILABLE);

    data(await setModule(superAdmin, "reminders", "ACTIVE"));
    actAs(owner);
    expect(await petAction(id, {})).toEqual({ ok: true, data: "done" });

    data(await setModule(superAdmin, "reminders", "INACTIVE"));
    actAs(owner);
    expect(await petAction(id, {})).toEqual(UNAVAILABLE);
    expect(await AppModuleModel.findById("reminders").lean()).toMatchObject({ state: "INACTIVE", previousState: "ACTIVE" });

    const own = await newHousehold(superAdmin);
    actAs(superAdmin);
    expect(await petAction(own.id, {})).toEqual(UNAVAILABLE);
  });

  it("refuses saves under maintenance, except from super admins", async () => {
    const { owner, id } = await newHousehold();
    const own = await newHousehold(superAdmin);
    data(await setModule(superAdmin, "reminders", "MAINTENANCE"));
    actAs(owner);
    expect(await petAction(id, {})).toEqual({ ok: false, error: MAINTENANCE_MESSAGE });
    actAs(superAdmin);
    expect(await petAction(own.id, {})).toEqual({ ok: true, data: "done" });
  });

  it("opens a beta module only to the chosen people and households", async () => {
    const [chosen, other, byHousehold] = [await newHousehold(), await newHousehold(), await newHousehold()];
    data(await setModule(superAdmin, "reminders", "BETA", { appRoles: [], emails: chosen.owner.email, householdIds: byHousehold.id }));
    for (const [household, expected] of [[chosen, true], [other, false], [byHousehold, true]] as const) {
      actAs(household.owner);
      expect((await petAction(household.id, {})).ok).toBe(expected);
    }
    const [listed] = await households.listHouseholds(chosen.owner);
    expect(listed.modules.reminders).toBe("open");
    const [notChosen] = await households.listHouseholds(other.owner);
    expect(notChosen.modules.reminders).toBeUndefined();
  });

  it("refuses unknown people and households in an audience", async () => {
    expect(await setModule(superAdmin, "reminders", "BETA", { ...audience, emails: "nobody@example.com" })).toEqual({
      ok: false,
      error: "No account uses nobody@example.com.",
    });
    expect((await setModule(superAdmin, "reminders", "BETA", { ...audience, householdIds: "0123456789abcdef01234567" })).ok).toBe(false);
  });

  it("can only be changed with permission", async () => {
    const staff = await register("ADMIN");
    expect(await setModule(staff, "reminders", "INACTIVE")).toEqual(NO_PERMISSION);
    actAs(superAdmin);
    data(await adminActions.savePermissions({ scope: "app", role: "ADMIN", permissions: [...defaultAppPermissions("ADMIN"), "modules.manage"] }));
    expect((await setModule(staff, "reminders", "INACTIVE")).ok).toBe(true);
    expect(await AuditLogModel.findOne({ action: "module.updated", actorId: staff.id }).lean()).toMatchObject({
      targetKey: "reminders",
      details: { from: "ACTIVE", to: "INACTIVE" },
    });
  });
});

describe("feature flags", () => {
  it("saves who a flag is for", async () => {
    const person = await register();
    actAs(superAdmin);
    data(
      await adminActions.saveFlag({
        key: "overview.weightTrends",
        defaultOn: false,
        allow: { appRoles: ["DEVELOPER"], emails: person.email, householdIds: "" },
        block: { emails: "", householdIds: "" },
      }),
    );
    const [flag] = await admin.listFlags();
    expect(flag).toMatchObject({ defaultOn: false, allow: { appRoles: ["DEVELOPER"], emails: [person.email] } });
    actAs(await register("ADMIN"));
    expect((await adminActions.saveFlag({ key: "overview.weightTrends", defaultOn: true, allow: audience, block: { emails: "", householdIds: "" } })))
      .toEqual(NO_PERMISSION);
  });
});

describe("roles and permissions", () => {
  it("can only be changed by a super admin", async () => {
    actAs(await register("ADMIN"));
    expect(await adminActions.savePermissions({ scope: "app", role: "ADMIN", permissions: ["modules.manage"] })).toEqual(NO_PERMISSION);
  });

  it("stores only differences from the defaults, and resets cleanly", async () => {
    actAs(superAdmin);
    data(await adminActions.savePermissions({ scope: "household", role: "FAMILY_ADMIN", permissions: defaultHouseholdPermissions("FAMILY_ADMIN").filter((p) => p !== "members.manage") }));
    expect(await RolePermissionModel.findById("household:FAMILY_ADMIN").lean()).toMatchObject({ grant: [], revoke: ["members.manage"] });
    data(await adminActions.savePermissions({ scope: "household", role: "FAMILY_ADMIN", permissions: [...defaultHouseholdPermissions("FAMILY_ADMIN")] }));
    expect(await RolePermissionModel.findById("household:FAMILY_ADMIN").lean()).toBeNull();
  });

  it("refuses owner-only permissions for other roles", async () => {
    actAs(superAdmin);
    expect((await adminActions.savePermissions({ scope: "household", role: "MEMBER", permissions: ["household.delete"] })).ok).toBe(false);
  });

  it("takes effect in households on the next request", async () => {
    const { owner, id } = await newHousehold();
    const familyAdmin = await join(owner, id, "FAMILY_ADMIN");
    const invite = () => householdActions.inviteMember(id, { email: `${randomUUID()}@example.com`, role: "VIEWER", accessEndsOn: "" });
    actAs(familyAdmin);
    expect((await invite()).ok).toBe(true);

    actAs(superAdmin);
    data(await adminActions.savePermissions({ scope: "household", role: "FAMILY_ADMIN", permissions: ["household.update"] }));
    actAs(familyAdmin);
    expect(await invite()).toEqual(NO_PERMISSION);
    actAs(owner);
    expect((await invite()).ok).toBe(true);
  });
});

describe("users", () => {
  it("suspends at once and restores", async () => {
    const user = await register();
    actAs(superAdmin);
    data(await adminActions.setUserStatus({ userId: user.id, status: "SUSPENDED" }));
    actAs(user);
    expect(await householdActions.createHousehold({ name: "x", type: "FAMILY", timezone: "UTC", currency: "INR", requestId: randomUUID() }))
      .toEqual({ ok: false, error: "Please log in again." });
    actAs(superAdmin);
    data(await adminActions.setUserStatus({ userId: user.id, status: "ACTIVE" }));
    expect(await UserModel.findById(user.id).lean()).toMatchObject({ status: "ACTIVE" });
    expect(await AuditLogModel.countDocuments({ targetId: user.id, action: { $in: ["user.suspended", "user.restored"] } })).toBe(2);
  });

  it("lets admins handle ordinary accounts only, and nobody handle themselves", async () => {
    const staff = await register("ADMIN");
    const [user, otherAdmin] = [await register(), await register("ADMIN")];
    actAs(staff);
    data(await adminActions.setUserStatus({ userId: user.id, status: "SUSPENDED" }));
    expect((await adminActions.setUserStatus({ userId: otherAdmin.id, status: "SUSPENDED" })).ok).toBe(false);
    expect((await adminActions.setUserStatus({ userId: staff.id, status: "SUSPENDED" })).ok).toBe(false);
    expect(await adminActions.setAppRole({ userId: user.id, appRole: "ADMIN" })).toEqual(NO_PERMISSION);
  });

  it("always keeps one active super admin", async () => {
    const [first, second] = [await register("SUPER_ADMIN"), await register("SUPER_ADMIN")];
    const others = { _id: { $nin: [first.id, second.id] }, appRole: "SUPER_ADMIN" as const };
    const demoted = (await UserModel.find(others).lean()).map((user) => user._id);
    await UserModel.updateMany(others, { $set: { appRole: "USER" } });
    try {
      actAs(first);
      data(await adminActions.setAppRole({ userId: second.id, appRole: "ADMIN" }));
      // Another super admin acting on the last one: here, `second` as it was a moment ago.
      const actor = { ...second, appRole: "SUPER_ADMIN" as const };
      await expect(admin.setAppRole(actor, first.id, "USER")).rejects.toThrow(/only active super admin/);
      await expect(admin.setUserStatus(actor, first.id, "SUSPENDED")).rejects.toThrow(/only active super admin/);
      expect(await adminActions.setAppRole({ userId: first.id, appRole: "USER" })).toEqual({ ok: false, error: "You can't change your own role." });
    } finally {
      await UserModel.updateMany({ _id: { $in: demoted } }, { $set: { appRole: "SUPER_ADMIN" } });
    }
  });

  it("adds and removes developers by email", async () => {
    const person = await register();
    actAs(superAdmin);
    data(await adminActions.addDeveloper({ email: person.email }));
    expect(await UserModel.findById(person.id).lean()).toMatchObject({ appRole: "DEVELOPER" });
    expect((await adminActions.addDeveloper({ email: person.email })).ok).toBe(false);
    expect((await adminActions.addDeveloper({ email: "nobody@example.com" })).ok).toBe(false);
  });
});

describe("households", () => {
  it("suspending hides a household from its members and stops its invitations", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    const { token } = data(await householdActions.inviteMember(id, { email: `${randomUUID()}@example.com`, role: "MEMBER", accessEndsOn: "" }));
    actAs(superAdmin);
    data(await adminActions.setHouseholdStatus({ householdId: id, status: "SUSPENDED" }));
    expect(await findHousehold(owner, id)).toBeNull();
    expect(await households.listHouseholds(owner)).toMatchObject([{ id, suspended: true }]);
    expect(await households.previewInvitation(token, null)).toBeNull();

    data(await adminActions.setHouseholdStatus({ householdId: id, status: "ACTIVE" }));
    expect(await findHousehold(owner, id)).not.toBeNull();
  });

  it("shows admins members, never more", async () => {
    const { owner, id } = await newHousehold();
    const { households: [found] } = await admin.listHouseholdsForAdmin(superAdmin, { query: id });
    expect(found).toMatchObject({ id, members: [{ email: owner.email, role: "OWNER" }] });
    actAs(await register("DEVELOPER"));
    expect(await adminActions.setHouseholdStatus({ householdId: id, status: "SUSPENDED" })).toEqual(NO_PERMISSION);
  });

  it("only the owner deletes, after typing the name", async () => {
    const { owner, id, name } = await newHousehold();
    const familyAdmin = await join(owner, id, "FAMILY_ADMIN");
    actAs(familyAdmin);
    expect(await householdActions.deleteHousehold(id, { confirmName: name })).toEqual(NO_PERMISSION);
    actAs(owner);
    expect((await householdActions.deleteHousehold(id, { confirmName: "wrong" })).ok).toBe(false);
    data(await householdActions.deleteHousehold(id, { confirmName: name }));
    expect(await HouseholdModel.exists({ _id: id })).toBeNull();
    expect(await HouseholdMemberModel.countDocuments({ householdId: id })).toBe(0);
    expect(await InvitationModel.countDocuments({ householdId: id })).toBe(0);
    expect(await AuditLogModel.findOne({ action: "household.deleted", targetId: id }).lean()).toMatchObject({ details: { name } });
  });
});

describe("registration switch", () => {
  const signUp = (email: string) => call("/sign-up/email", { name: "New Person", email, password: "correct horse battery" });

  it("closes and reopens registration", async () => {
    actAs(superAdmin);
    data(await adminActions.saveSettings({ registration: "CLOSED" }));
    const closed = await signUp(`${randomUUID()}@example.com`);
    expect(closed.status).toBe(403);
    expect(await closed.json()).toMatchObject({ code: "REGISTRATION_CLOSED" });

    // The setup command still works.
    const email = `${randomUUID()}@example.com`;
    await createSuperAdmin(email, "Setup Person");
    await UserModel.updateOne({ email }, { $set: { appRole: "USER" } });

    data(await adminActions.saveSettings({ registration: "OPEN" }));
    expect((await signUp(`${randomUUID()}@example.com`)).status).toBe(200);
  });

  it("lets only invited emails register when invite-only", async () => {
    const { owner, id } = await newHousehold();
    actAs(superAdmin);
    data(await adminActions.saveSettings({ registration: "INVITE_ONLY" }));
    const invited = `${randomUUID()}@example.com`;
    actAs(owner);
    data(await householdActions.inviteMember(id, { email: invited, role: "MEMBER", accessEndsOn: "" }));
    expect((await signUp(`${randomUUID()}@example.com`)).status).toBe(403);
    expect((await signUp(invited)).status).toBe(200);
  });

  it("can only be changed with permission", async () => {
    actAs(await register("ADMIN"));
    expect(await adminActions.saveSettings({ registration: "CLOSED" })).toEqual(NO_PERMISSION);
  });
});

describe("themes and the audit log", () => {
  it("publishes unique themes and removes them", async () => {
    actAs(superAdmin);
    const name = `Sea ${randomUUID().slice(0, 6)}`;
    const seeds = { primary: "#0B4F71", secondary: "#4b6273", tertiary: "#5e4b8b" };
    data(await adminActions.publishTheme({ name, seeds }));
    expect((await adminActions.publishTheme({ name: name.toUpperCase(), seeds })).ok).toBe(false);
    const theme = (await admin.listThemes()).find((t) => t.name === name)!;
    expect(theme.seeds.primary).toBe("#0b4f71");
    data(await adminActions.removeTheme({ themeId: theme.id }));
    expect((await adminActions.removeTheme({ themeId: theme.id })).ok).toBe(false);
  });

  it("lists entries newest first with names, filtered by area", async () => {
    const { owner } = await newHousehold();
    actAs(superAdmin);
    data(await adminActions.setUserStatus({ userId: owner.id, status: "SUSPENDED" }));
    const { entries } = await admin.listAudit({ area: "user" });
    expect(entries[0]).toMatchObject({ action: "user.suspended", target: `Test Person (${owner.email})` });
    expect(entries.every((entry) => entry.action.startsWith("user."))).toBe(true);
  });
});
