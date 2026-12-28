"use client";

import { Palette, PawPrint, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useHouseholds } from "@/modules/households/components/household-provider";
import { HouseholdSwitcher } from "./household-switcher";
import { householdPath, HOUSEHOLD_NAV, MAIN_NAV, visibleItems } from "./navigation";
import { NavLink } from "./nav-link";
import { CountBadge, itemClass, SidebarFrame } from "./sidebar-parts";



/**
 * Icon rail on tablets, full sidebar on desktops, hidden on phones.
 * `adminBadge` is null for people who can't open the admin panel.
 */
export function Sidebar({ user, adminBadge }: { user: ReactNode; adminBadge: number | null }) {
  const { current } = useHouseholds();
  return (
    <SidebarFrame>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-center gap-2.5 lg:justify-start lg:px-2">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <PawPrint className="size-4.5" aria-hidden />
          </span>
          <span className="hidden font-headline text-headline-sm lg:block">PetOS</span>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-0.5">
          {current && visibleItems(MAIN_NAV, current).map((item) => (
            <SidebarLink key={item.slug} href={householdPath(current.id, item.slug)} label={item.label}>
              <item.icon aria-hidden />
            </SidebarLink>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <HouseholdSwitcher />
        <nav aria-label="Account and household" className="flex flex-col gap-0.5">
          {current && visibleItems(HOUSEHOLD_NAV, current).map((item) => (
            <SidebarLink key={item.slug} href={householdPath(current.id, item.slug)} label={item.label}>
              <item.icon aria-hidden />
            </SidebarLink>
          ))}
          <SidebarLink href="/account/appearance" label="Appearance">
            <Palette aria-hidden />
          </SidebarLink>
          {adminBadge !== null && (
            <SidebarLink href="/admin" label="Admin panel">
              <ShieldCheck aria-hidden />
              <CountBadge count={adminBadge} className="absolute -top-1 -right-1 lg:static lg:ml-auto" />
            </SidebarLink>
          )}
        </nav>
        <div className="min-h-11 border-t pt-2">{user}</div>
      </div>
    </SidebarFrame>
  );
}

function SidebarLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  const [icon, ...rest] = Array.isArray(children) ? children : [children];
  return (
    <NavLink href={href} title={label} className={itemClass}>
      {icon}
      <span className="sr-only truncate lg:not-sr-only">{label}</span>
      {rest}
    </NavLink>
  );
}
