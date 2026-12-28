import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getConfig } from "@/server/access/config";
import { appPermissionsOf, type AppPermission, type AppRole } from "@/server/access/permissions";
import { getAuth } from ".";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  appRole: AppRole;
  mustChangePassword: boolean;
  /** Worked out from the role and the admin panel's changes, once per request. */
  permissions: AppPermission[];
};

/** Checked against the database once per request, never remembered between requests. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const requestHeaders = await headers();
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session || session.user.status !== "ACTIVE") return null;
  const { id, name, email, mustChangePassword } = session.user;
  const appRole = session.user.appRole as AppRole;
  const permissions = appPermissionsOf(appRole, (await getConfig()).roles);
  return { id, name, email, appRole, mustChangePassword, permissions };
});

/** For pages. Someone with a temporary password can only reach the change-password page. */
export async function requireUser({ allowTemporaryPassword = false } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !allowTemporaryPassword) redirect("/change-password");
  return user;
}
