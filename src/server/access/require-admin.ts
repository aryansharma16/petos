import "server-only";
import { notFound } from "next/navigation";
import { requireUser, type CurrentUser } from "@/server/auth/session";
import { can, isStaff, type AppPermission } from "./permissions";

export type AdminPermission = AppPermission | "SUPER_ADMIN";

export function allows(user: CurrentUser, permission: AdminPermission) {
  return permission === "SUPER_ADMIN" ? user.appRole === "SUPER_ADMIN" : can(user, permission);
}

/** For every admin page. Anyone without the permission sees "not found", as if it didn't exist. */
export async function requireAdmin(permission?: AdminPermission): Promise<CurrentUser> {
  const user = await requireUser();
  if (!isStaff(user) || (permission && !allows(user, permission))) notFound();
  return user;
}
