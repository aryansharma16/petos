"use client";

import { Check, ChevronsUpDown, House, Plus } from "lucide-react";
import Link from "next/link";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useHouseholds } from "@/modules/households/components/household-provider";
import { ROLE_INFO } from "@/modules/households/schema";
import { householdPath } from "./navigation";

const rowClass = "flex min-h-11 items-center gap-3 rounded-md px-3 py-1.5 text-body-lg hover:bg-accent [&_svg]:size-5 [&_svg]:shrink-0";

/** Links to every household. Must be inside a dialog, which each link closes. */
export function HouseholdList() {
  const { households, current } = useHouseholds();
  return (
    <div className="grid gap-1">
      {households.map(({ id, name, role, suspended }) => suspended ? (
        <div key={id} className={`${rowClass} cursor-default text-muted-foreground hover:bg-transparent`}>
          <House aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate">{name}</span>
            <span className="block text-body-sm">Suspended. Contact the administrator.</span>
          </span>
        </div>
      ) : (
        <DialogClose asChild key={id}>
          <Link href={householdPath(id, "overview")} aria-current={id === current?.id || undefined} className={rowClass}>
            <House aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{name}</span>
              <span className="block text-body-sm text-muted-foreground">{ROLE_INFO[role].label}</span>
            </span>
            {id === current?.id && <Check className="text-primary" aria-hidden />}
          </Link>
        </DialogClose>
      ))}
      <DialogClose asChild>
        <Link href="/onboarding" className={rowClass}>
          <Plus aria-hidden />
          New household
        </Link>
      </DialogClose>
    </div>
  );
}

export function HouseholdSwitcher() {
  const { current } = useHouseholds();
  return (
    <Dialog>
      <DialogTrigger
        title={current?.name}
        className="flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-md border bg-card px-2.5 py-2 hover:bg-accent lg:justify-start pointer-coarse:min-h-11"
      >
        <House className="size-4 shrink-0 text-primary" aria-hidden />
        <span className="sr-only lg:hidden">Switch household:</span>
        <span className="sr-only min-w-0 flex-1 truncate text-left text-label-md lg:not-sr-only">
          {current?.name ?? "No household yet"}
        </span>
        <ChevronsUpDown className="hidden size-4 shrink-0 text-muted-foreground lg:block" aria-hidden />
      </DialogTrigger>
      <DialogContent title="Households">
        <HouseholdList />
      </DialogContent>
    </Dialog>
  );
}
