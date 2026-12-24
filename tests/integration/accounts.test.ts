import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/modules/accounts/actions";
import { PasswordResetRequestModel, UserModel } from "@/modules/accounts/models";
import * as accounts from "@/modules/accounts/service";
import type { AppRole } from "@/server/access/permissions";
import { AuditLogModel } from "@/server/audit";
import { getAuth } from "@/server/auth";
import { connectDb } from "@/server/db/connection";
import { withinLimit } from "@/server/rate-limit";
import { DEFAULT_APPEARANCE } from "@/theme/appearance";

/** The headers the "browser" sends to Server Actions in these tests. */
let requestHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

const PASSWORD = "correct horse battery";
const newIp = () => Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join(".");

async function call(path: string, body: object, headers: Record<string, string> = {}) {
  const auth = await getAuth();
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-forwarded-for": newIp(), ...headers },
      body: JSON.stringify(body),
    }),
  );
}

const cookieOf = (response: Response) => response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const logIn = (email: string, password: string) => call("/sign-in/email", { email, password });

async function register(role: AppRole = "USER", extra: object = {}) {
  const email = `${randomUUID()}@example.com`;
  const response = await call("/sign-up/email", { name: "Test Person", email, password: PASSWORD, ...extra });
  expect(response.status).toBe(200);
  const user = await UserModel.findOneAndUpdate({ email }, { $set: { appRole: role } }).orFail().lean();
  return { id: String(user._id), email, appRole: role, cookie: cookieOf(response) };
}

function actAs(user?: { cookie: string }) {
  requestHeaders = new Headers({ "x-forwarded-for": newIp(), ...(user && { cookie: user.cookie }) });
}

async function pendingRequest(email: string) {
  await accounts.requestPasswordReset(email);
  const user = await UserModel.findOne({ email }).orFail().lean();
  return String((await PasswordResetRequestModel.findOne({ userId: user._id, status: "PENDING" }).orFail().lean())._id);
}

beforeAll(async () => {
  await connectDb();
  await Promise.all([PasswordResetRequestModel.init(), AuditLogModel.init()]);
});
beforeEach(() => actAs());

describe("registration", () => {
  it("stores ObjectIds and hashes the password", async () => {
    const { id, email } = await register();
    const { connection } = await connectDb();
    const account = await connection.db!.collection("accounts").findOne({ userId: new Types.ObjectId(id) });
    expect(account?.password).toBeTruthy();
    expect(account?.password).not.toContain(PASSWORD);
    expect(await UserModel.findOne({ email }).lean()).toMatchObject({ appRole: "USER", status: "ACTIVE", mustChangePassword: false });
  });

  it.each([{ appRole: "SUPER_ADMIN" }, { status: "ACTIVE", mustChangePassword: true }])(
    "never lets someone set protected fields: %o",
    async (extra) => {
      const email = `${randomUUID()}@example.com`;
      await call("/sign-up/email", { name: "Sneaky", email, password: PASSWORD, ...extra });
      const user = await UserModel.findOne({ email }).lean();
      if (user) expect(user).toMatchObject({ appRole: "USER", mustChangePassword: false });

      const normal = await register();
      await call("/update-user", extra, { cookie: normal.cookie });
      expect(await UserModel.findById(normal.id).lean()).toMatchObject({ appRole: "USER", mustChangePassword: false });
    },
  );

  it("refuses weak passwords, empty names and a repeated email in different case", async () => {
    const { email } = await register();
    const body = { name: "A", email: `${randomUUID()}@example.com`, password: PASSWORD };
    expect((await call("/sign-up/email", { ...body, password: "short" })).ok).toBe(false);
    expect((await call("/sign-up/email", { ...body, name: "   " })).ok).toBe(false);
    expect((await call("/sign-up/email", { ...body, email: email.toUpperCase() })).ok).toBe(false);
    expect(await UserModel.countDocuments({ email })).toBe(1);
  });
});

describe("login", () => {
  it("gives the same answer for a wrong password and an unknown email", async () => {
    const { email } = await register();
    const [wrong, unknown] = await Promise.all([logIn(email, "not the password"), logIn("nobody@example.com", PASSWORD)]);
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it("blocks repeated attempts from one address", async () => {
    const headers = { "x-forwarded-for": newIp() };
    const attempts = [];
    for (let i = 0; i < 11; i++) attempts.push((await call("/sign-in/email", { email: "x@example.com", password: "wrong" }, headers)).status);
    expect(attempts.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(attempts[10]).toBe(429);
  });

  it("locks out a suspended user, including sessions already open", async () => {
    const user = await register();
    await UserModel.updateOne({ _id: user.id }, { $set: { status: "SUSPENDED" } });
    const response = await logIn(user.email, PASSWORD);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "ACCOUNT_SUSPENDED" });
    expect((await logIn(user.email, "wrong password")).status).toBe(401);
    actAs(user);
    expect(await actions.updateProfile({ name: "Still here" })).toEqual({ ok: false, error: "Please log in again." });
  });
});

describe("forgotten password", () => {
  it("answers the same for known and unknown emails, and keeps one request each", async () => {
    const { id, email } = await register();
    const known = await actions.requestPasswordReset({ email });
    const unknown = await actions.requestPasswordReset({ email: "nobody@example.com" });
    expect(known).toEqual(unknown);
    await Promise.all([accounts.requestPasswordReset(email), accounts.requestPasswordReset(email)]);
    expect(await PasswordResetRequestModel.countDocuments({ userId: id })).toBe(1);
  });

  it("runs from request to a new password of the user's own", async () => {
    const admin = await register("SUPER_ADMIN");
    const user = await register();
    const requestId = await pendingRequest(user.email);

    actAs(admin);
    const issued = await actions.issueTemporaryPassword({ requestId });
    if (!issued.ok) throw new Error(issued.error);
    const temporary = issued.data.password;
    expect(temporary).toMatch(/^([A-HJ-KM-NP-Z2-9]{4}-){3}[A-HJ-KM-NP-Z2-9]{4}$/);

    // Old password and old session are both dead.
    expect((await logIn(user.email, PASSWORD)).status).toBe(401);
    actAs(user);
    expect((await actions.updateProfile({ name: "Old session" })).ok).toBe(false);

    // The temporary password opens nothing except the password change.
    const session = await logIn(user.email, temporary);
    expect(session.status).toBe(200);
    actAs({ cookie: cookieOf(session) });
    expect(await actions.updateProfile({ name: "Too early" })).toEqual({ ok: false, error: "Change your temporary password first." });
    expect((await actions.saveAppearance(DEFAULT_APPEARANCE)).ok).toBe(false);

    const mine = "my very own password";
    const change = { currentPassword: temporary, newPassword: mine, confirmPassword: mine };
    expect((await actions.changePassword({ ...change, currentPassword: "guess" })).ok).toBe(false);
    expect((await actions.changePassword({ ...change, newPassword: temporary, confirmPassword: temporary })).ok).toBe(false);
    expect(await actions.changePassword(change)).toEqual({ ok: true, data: undefined });

    expect((await logIn(user.email, temporary)).status).toBe(401);
    const final = await logIn(user.email, mine);
    actAs({ cookie: cookieOf(final) });
    expect((await actions.updateProfile({ name: "Back again" })).ok).toBe(true);

    const log = await AuditLogModel.find({ targetId: user.id }).lean();
    expect(log.map((entry) => entry.action).sort()).toEqual(["user.passwordChanged", "user.temporaryPasswordIssued"]);
    expect(JSON.stringify(log)).not.toContain(temporary);
  });

  it("refuses an expired temporary password", async () => {
    const admin = await register("SUPER_ADMIN");
    const user = await register();
    const { password } = await accounts.issueTemporaryPassword(admin, await pendingRequest(user.email));
    await UserModel.updateOne({ _id: user.id }, { $set: { tempPasswordExpiresAt: new Date(Date.now() - 1000) } });
    const response = await logIn(user.email, password);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "TEMPORARY_PASSWORD_EXPIRED" });
  });

  it("lets only one of two simultaneous clicks through", async () => {
    const admin = await register("SUPER_ADMIN");
    const requestId = await pendingRequest((await register()).email);
    const results = await Promise.allSettled([1, 2].map(() => accounts.issueTemporaryPassword(admin, requestId)));
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it.each(["USER", "DEVELOPER", "ADMIN"] as const)("refuses a %s, and a visitor", async (role) => {
    const requestId = await pendingRequest((await register()).email);
    const refused = { ok: false, error: "You don't have permission to do that." };
    actAs(await register(role));
    expect(await actions.issueTemporaryPassword({ requestId })).toEqual(refused);
    expect(await actions.dismissPasswordRequest({ requestId })).toEqual(refused);
    actAs();
    expect(await actions.issueTemporaryPassword({ requestId })).toEqual({ ok: false, error: "Please log in again." });
  });

  it("doesn't let a super admin handle their own request", async () => {
    const admin = await register("SUPER_ADMIN");
    await expect(accounts.issueTemporaryPassword(admin, await pendingRequest(admin.email))).rejects.toThrow(/can't handle/);
  });
});

describe("super admin script", () => {
  it("creates the account, then takes back an email someone else registered", async () => {
    const email = `${randomUUID()}@example.com`;
    const first = await accounts.createSuperAdmin(email, "Owner");
    expect(first.existed).toBe(false);
    expect((await logIn(email, first.password)).status).toBe(200);

    const squatter = await register();
    const second = await accounts.createSuperAdmin(squatter.email, "Owner");
    expect(second.existed).toBe(true);
    expect((await logIn(squatter.email, PASSWORD)).status).toBe(401);
    actAs(squatter);
    expect((await actions.updateProfile({ name: "Squatter" })).ok).toBe(false);
    expect(await UserModel.findById(squatter.id).lean()).toMatchObject({ appRole: "SUPER_ADMIN", mustChangePassword: true });
  });
});

describe("saved theme", () => {
  it("belongs to the account and rejects bad values", async () => {
    const [one, two] = [await register(), await register()];
    const dark = { ...DEFAULT_APPEARANCE, mode: "dark" as const };
    actAs(one);
    expect((await actions.saveAppearance(dark)).ok).toBe(true);
    expect(await accounts.getSavedAppearance(one.id)).toEqual(dark);
    expect(await accounts.getSavedAppearance(two.id)).toBeNull();
    expect((await actions.saveAppearance({ ...dark, seeds: { ...dark.seeds, primary: "red;}" } })).ok).toBe(false);
  });
});

describe("action limits", () => {
  it("counts simultaneous uses exactly and starts again after the window", async () => {
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 8 }, () => withinLimit(key, 5, 60)));
    expect(results.filter(Boolean)).toHaveLength(5);
    const short = randomUUID();
    await withinLimit(short, 1, 0.05);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(await withinLimit(short, 1, 60)).toBe(true);
  });
});
