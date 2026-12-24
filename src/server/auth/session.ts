import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { AppRole } from "@/server/access/permissions";
import { getAuth } from ".";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  appRole: AppRole;
  mustChangePassword: boolean;
};

/** Checked against the database once per request, never remembered between requests. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const requestHeaders = await headers();
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session || session.user.status !== "ACTIVE") return null;
  const { id, name, email, appRole, mustChangePassword } = session.user;
  return { id, name, email, appRole: appRole as AppRole, mustChangePassword };
});

/** For pages. Someone with a temporary password can only reach the change-password page. */
export async function requireUser({ allowTemporaryPassword = false } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !allowTemporaryPassword) redirect("/change-password");
  return user;
}
