"use client";

import { LayoutGrid, List, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/field";
import { formatAge } from "@/lib/age";
import { cn } from "@/lib/cn";
import { speciesOf } from "@/species/registry";
import { archivedLabel, formatCount, speciesLine } from "../format";
import { SEXES } from "../schema";
import type { GroupSummary, PetSummary } from "../service";
import { PetAvatar } from "./pet-avatar";

type Item = PetSummary | GroupSummary;
type Kind = "both" | "pets" | "groups";

type Props = {
  householdId: string;
  pets: PetSummary[];
  /** Null when this person can't see groups; then there is no pets/groups filter. */
  groups: GroupSummary[] | null;
  today: string;
  /** Off on the groups page, which lists only groups. */
  kindFilter?: boolean;
};

const pathOf = (householdId: string, item: Item) => householdPath(householdId, `${item.kind === "pet" ? "pets" : "groups"}/${item.id}`);
const subtitle = (item: Item) => speciesLine(item.species, item.kind === "pet" ? item.breed : item.variety);
const ageOf = (item: PetSummary, today: string) =>
  formatAge(item.birthDate, today, { approximate: item.birthDateApproximate, short: true }) ?? "Not known";

const chipClass =
  "inline-flex h-9 cursor-pointer items-center rounded-full border px-3.5 text-label-lg whitespace-nowrap transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground pointer-coarse:h-11";

/** Finds pets by name, breed, species and type. Everything is filtered here, since a household has few pets. */
export function PetBrowser({ householdId, pets, groups, today, kindFilter = true }: Props) {
  const [query, setQuery] = useState("");
  const [species, setSpecies] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>("both");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [showArchived, setShowArchived] = useState(false);

  const all: Item[] = [...pets, ...(groups ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const archivedCount = all.filter((item) => item.status === "ARCHIVED").length;
  const words = query.trim().toLowerCase();
  const matching = all.filter(
    (item) =>
      (showArchived || item.status === "ACTIVE") &&
      (kind === "both" || (kind === "pets") === (item.kind === "pet")) &&
      (!words || `${item.name} ${subtitle(item)}`.toLowerCase().includes(words)),
  );
  const counts = new Map<string, number>();
  for (const item of matching) counts.set(item.species, (counts.get(item.species) ?? 0) + 1);
  const shown = species ? matching.filter((item) => item.species === species) : matching;

  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 flex-1 basis-64">
            <span className="sr-only">Search by name or breed</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or breed"
              className="h-11 w-full rounded-md border border-outline bg-card pr-3 pl-9 text-base md:h-9 md:text-body-md pointer-coarse:h-11"
            />
          </label>
          {groups && kindFilter && (
            <select
              aria-label="Show pets, groups or both"
              value={kind}
              onChange={(event) => setKind(event.target.value as Kind)}
              className="h-11 cursor-pointer rounded-md border border-outline bg-card px-3 text-base md:h-9 md:text-body-md pointer-coarse:h-11"
            >
              <option value="both">Pets and groups</option>
              <option value="pets">Pets only</option>
              <option value="groups">Groups only</option>
            </select>
          )}
          <div className="hidden rounded-md border bg-muted p-0.5 md:flex" role="group" aria-label="Layout">
            {(["grid", "list"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded px-3 text-label-lg text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
              >
                {option === "grid" ? <LayoutGrid className="size-4" aria-hidden /> : <List className="size-4" aria-hidden />}
                {option === "grid" ? "Grid" : "List"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Species">
          <button type="button" className={chipClass} aria-pressed={species === null} onClick={() => setSpecies(null)}>
            All ({matching.length})
          </button>
          {[...counts].map(([key, count]) => (
            <button key={key} type="button" className={chipClass} aria-pressed={species === key} onClick={() => setSpecies(species === key ? null : key)}>
              {speciesOf(key).plural} ({count})
            </button>
          ))}
          {archivedCount > 0 && (
            <CheckboxField
              label={`Show archived (${archivedCount})`}
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
              className="ml-auto items-center"
            />
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <Card className="px-6 py-12 text-center text-muted-foreground">Nothing matches. Try another search or filter.</Card>
      ) : (
        <>
          <ul className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", view === "list" && "md:hidden")} aria-label="Pets">
            {shown.map((item) => (
              <li key={item.id}>
                <PetCard householdId={householdId} item={item} today={today} />
              </li>
            ))}
          </ul>
          {view === "list" && <PetTable householdId={householdId} items={shown} today={today} />}
        </>
      )}
    </div>
  );
}

function TypeBadge({ item }: { item: Item }) {
  return <Badge>{item.kind === "pet" ? "Individual" : `Group • ${formatCount(item.count)}`}</Badge>;
}

function StatusBadge({ item }: { item: Item }) {
  if (item.status !== "ARCHIVED") return null;
  return <Badge tone="warning">{item.kind === "pet" ? archivedLabel(item.archivedReason) : "Archived"}</Badge>;
}

function PetCard({ householdId, item, today }: { householdId: string; item: Item; today: string }) {
  const stats =
    item.kind === "pet"
      ? [["Age", ageOf(item, today)], ["Sex", SEXES[item.sex]]]
      : [["How many", formatCount(item.count)]];
  return (
    <Link
      href={pathOf(householdId, item)}
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm transition-colors hover:border-primary",
        item.status === "ARCHIVED" && "opacity-75",
      )}
    >
      <PetAvatar species={item.species} className="h-28 w-full [&_svg]:size-12" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-title-lg break-words">{item.name}</h2>
              <TypeBadge item={item} />
            </div>
            <p className="text-body-sm text-muted-foreground">{subtitle(item)}</p>
          </div>
          <StatusBadge item={item} />
        </div>
        <dl className="mt-auto grid grid-cols-2 gap-2 border-t pt-3">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-label-md text-muted-foreground">{label}</dt>
              <dd className="text-title-sm tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Link>
  );
}

function PetTable({ householdId, items, today }: { householdId: string; items: Item[]; today: string }) {
  return (
    <Card className="hidden overflow-x-auto md:block">
      <table className="w-full text-left text-body-md">
        <thead className="border-b text-label-lg text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3">Name</th>
            <th scope="col" className="px-4 py-3">Species and breed</th>
            <th scope="col" className="px-4 py-3">Type</th>
            <th scope="col" className="px-4 py-3">Age or count</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Status</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b last:border-0 hover:bg-accent">
              <td className="px-4 py-3">
                <Link href={pathOf(householdId, item)} className="flex items-center gap-3 text-title-md hover:underline">
                  <PetAvatar species={item.species} className="size-8 rounded-full" />
                  {item.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">{subtitle(item)}</td>
              <td className="px-4 py-3"><TypeBadge item={item} /></td>
              <td className="px-4 py-3 tabular-nums">{item.kind === "pet" ? ageOf(item, today) : formatCount(item.count)}</td>
              <td className="px-4 py-3"><StatusBadge item={item} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
