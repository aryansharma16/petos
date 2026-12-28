"use client";

import { Camera, CircleUserRound, HeartPulse, House, Menu, PawPrint, Plus, ShieldCheck, Utensils } from "lucide-react";
import type { ReactNode } from "react";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useHouseholds } from "@/modules/households/components/household-provider";
import type { ModuleKey } from "@/server/access/modules";
import { HouseholdList } from "./household-switcher";
import { householdPath, HOUSEHOLD_NAV, MAIN_NAV, visibleItems } from "./navigation";
import { NavLink } from "./nav-link";
import { CountBadge } from "./sidebar-parts";

const tabClass =
  "relative flex h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-label-md text-muted-foreground aria-[current=page]:text-primary [&_svg]:size-5";

const inBar = new Set(["overview", "pets", "health"]);

const ADD_LINKS: { module: ModuleKey; slug: string; icon: ReactNode; label: string }[] = [
  { module: "pets", slug: "pets/new", icon: <PawPrint />, label: "Add a pet" },
  { module: "nutrition", slug: "nutrition", icon: <Utensils />, label: "Log a meal" },
  { module: "health", slug: "health", icon: <HeartPulse />, label: "Add a health record" },
  { module: "gallery", slug: "gallery", icon: <Camera />, label: "Add a photo" },
];

/** Phone navigation. Tablets and up use the sidebar. Only modules open to this person appear. */
export function BottomNav({ adminBadge }: { adminBadge: number | null }) {
  const { current } = useHouseholds();
  if (!current) return null; // Only possible on Account, which links to creating one.
  const path = (slug: string) => householdPath(current.id, slug);
  const shown = (module: ModuleKey) => module in current.modules;
  const addLinks = ADD_LINKS.filter((link) => shown(link.module) && (link.slug !== "pets/new" || current.canAddPets));

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <NavLink href={path("overview")} className={tabClass}>
        <House aria-hidden />
        Home
      </NavLink>
      {shown("pets") && (
        <NavLink href={path("pets")} className={tabClass}>
          <PawPrint aria-hidden />
          Pets
        </NavLink>
      )}

      {addLinks.length > 0 && (
        <Dialog>
          <DialogTrigger className={tabClass} aria-label="Add">
            <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Plus aria-hidden />
            </span>
          </DialogTrigger>
          <DialogContent title="Add">
            <div className="grid gap-1">
              {addLinks.map((link) => (
                <SheetLink key={link.slug} href={path(link.slug)} icon={link.icon}>{link.label}</SheetLink>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {shown("health") && (
        <NavLink href={path("health")} className={tabClass}>
          <HeartPulse aria-hidden />
          Health
        </NavLink>
      )}

      <Dialog>
        <DialogTrigger className={tabClass}>
          <Menu aria-hidden />
          More
          {adminBadge !== null && <CountBadge count={adminBadge} className="absolute top-1.5 right-[calc(50%-1.5rem)]" />}
        </DialogTrigger>
        <DialogContent title="More">
          <div className="grid gap-1">
            {visibleItems([...MAIN_NAV, ...HOUSEHOLD_NAV], current)
              .filter((item) => !inBar.has(item.slug))
              .map((item) => (
                <SheetLink key={item.slug} href={path(item.slug)} icon={<item.icon />}>
                  {item.label}
                </SheetLink>
              ))}
            <SheetLink href="/account" icon={<CircleUserRound />}>Account and appearance</SheetLink>
            {adminBadge !== null && (
              <SheetLink href="/admin" icon={<ShieldCheck />}>
                <span className="flex-1">Admin panel</span>
                <CountBadge count={adminBadge} />
              </SheetLink>
            )}
          </div>
          <h3 className="mt-4 mb-1 border-t px-3 pt-4 text-label-md text-muted-foreground">Households</h3>
          <HouseholdList />
        </DialogContent>
      </Dialog>
    </nav>
  );
}

function SheetLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <DialogClose asChild>
      <NavLink
        href={href}
        className="flex h-11 items-center gap-3 rounded-md px-3 text-body-lg hover:bg-accent aria-[current=page]:bg-primary-tint aria-[current=page]:text-primary-tint-foreground [&_svg]:size-5"
      >
        {icon}
        {children}
      </NavLink>
    </DialogClose>
  );
}
