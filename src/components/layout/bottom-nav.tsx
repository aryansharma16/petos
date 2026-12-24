"use client";

import { Camera, CircleUserRound, HeartPulse, House, Menu, PawPrint, Plus, Utensils } from "lucide-react";
import type { ReactNode } from "react";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { householdPath, HOUSEHOLD_NAV, MAIN_NAV } from "./navigation";
import { NavLink } from "./nav-link";

const tabClass =
  "flex h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-label-md text-muted-foreground aria-[current=page]:text-primary [&_svg]:size-5";

const inBar = new Set(["overview", "pets", "health"]);

/** Phone navigation. Tablets and up use the sidebar. */
export function BottomNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <NavLink href={householdPath("overview")} className={tabClass}>
        <House aria-hidden />
        Home
      </NavLink>
      <NavLink href={householdPath("pets")} className={tabClass}>
        <PawPrint aria-hidden />
        Pets
      </NavLink>

      <Dialog>
        <DialogTrigger className={tabClass} aria-label="Add">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <Plus aria-hidden />
          </span>
        </DialogTrigger>
        <DialogContent title="Add">
          <div className="grid gap-1">
            <SheetLink href={householdPath("pets")} icon={<PawPrint />}>Add a pet</SheetLink>
            <SheetLink href={householdPath("nutrition")} icon={<Utensils />}>Log a meal</SheetLink>
            <SheetLink href={householdPath("health")} icon={<HeartPulse />}>Add a health record</SheetLink>
            <SheetLink href={householdPath("gallery")} icon={<Camera />}>Add a photo</SheetLink>
          </div>
        </DialogContent>
      </Dialog>

      <NavLink href={householdPath("health")} className={tabClass}>
        <HeartPulse aria-hidden />
        Health
      </NavLink>

      <Dialog>
        <DialogTrigger className={tabClass}>
          <Menu aria-hidden />
          More
        </DialogTrigger>
        <DialogContent title="More">
          <div className="grid gap-1">
            {[...MAIN_NAV, ...HOUSEHOLD_NAV]
              .filter((item) => !inBar.has(item.slug))
              .map((item) => (
                <SheetLink key={item.slug} href={householdPath(item.slug)} icon={<item.icon />}>
                  {item.label}
                </SheetLink>
              ))}
            <SheetLink href="/account" icon={<CircleUserRound />}>Account and appearance</SheetLink>
          </div>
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
