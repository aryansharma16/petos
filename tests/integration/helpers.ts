import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import { UserModel } from "@/modules/accounts/models";
import { appPermissionsOf, type AppRole } from "@/server/access/permissions";
import { getAuth } from "@/server/auth";

export const PASSWORD = "correct horse battery";
export const newIp = () => Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join(".");

/** The headers the "browser" sends to Server Actions. Test files mock next/headers with this. */
export const browser = { headers: new Headers() };

export function actAs(user?: { cookie: string }) {
  browser.headers = new Headers({ "x-forwarded-for": newIp(), ...(user && { cookie: user.cookie }) });
}

export async function call(path: string, body: object, headers: Record<string, string> = {}) {
  const auth = await getAuth();
  return auth.handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-forwarded-for": newIp(), ...headers },
      body: JSON.stringify(body),
    }),
  );
}

export const cookieOf = (response: Response) => response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

export async function register(role: AppRole = "USER", extra: object = {}) {
  const email = `${randomUUID()}@example.com`;
  const response = await call("/sign-up/email", { name: "Test Person", email, password: PASSWORD, ...extra });
  expect(response.status).toBe(200);
  const user = await UserModel.findOneAndUpdate({ email }, { $set: { appRole: role } }).orFail().lean();
  return {
    id: String(user._id),
    name: "Test Person",
    email,
    appRole: role,
    permissions: appPermissionsOf(role),
    mustChangePassword: false,
    cookie: cookieOf(response),
  };
}
