import {
  Blocks, Flag, History, House, KeyRound, LayoutDashboard, Palette, ShieldCheck,
  SlidersHorizontal, Terminal, Users, type LucideIcon,
} from "lucide-react";
import type { AdminPermission } from "@/server/access/require-admin";

export type AdminMenuItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Null: everyone who can open the admin panel. */
  permission: AdminPermission | null;
};

/** Each page also checks its own permission; hiding a link is only a convenience. */
export const ADMIN_MENU: AdminMenuItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, permission: null },
  { href: "/admin/users", label: "Users", icon: Users, permission: "users.view" },
  { href: "/admin/password-requests", label: "Password requests", icon: KeyRound, permission: "users.issueTemporaryPassword" },
  { href: "/admin/households", label: "Households", icon: House, permission: "households.view" },
  { href: "/admin/modules", label: "Modules", icon: Blocks, permission: "modules.manage" },
  { href: "/admin/flags", label: "Feature flags", icon: Flag, permission: "flags.manage" },
  { href: "/admin/roles", label: "Roles & permissions", icon: ShieldCheck, permission: "SUPER_ADMIN" },
  { href: "/admin/developers", label: "Developer access", icon: Terminal, permission: "SUPER_ADMIN" },
  { href: "/admin/themes", label: "Themes", icon: Palette, permission: "themes.manage" },
  { href: "/admin/audit", label: "Audit log", icon: History, permission: "audit.view" },
  { href: "/admin/settings", label: "Settings", icon: SlidersHorizontal, permission: "settings.manage" },
];
