import { Check, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyNote, SectionCard, StatCard } from "@/components/ui/stat-card";
import { formatAge } from "@/lib/age";
import { addDays, dateIn, relativeDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/cn";
import { canSeeExpenses, changeFromLastMonth, loadExpenses } from "@/modules/expenses/service";
import { WeightChart } from "@/modules/health/components/weight-chart";
import { formatWeight } from "@/modules/health/schema";
import { loadHealth } from "@/modules/health/service";
import { loadNutrition } from "@/modules/nutrition/service";
import { PetAvatar } from "@/modules/pets/components/pet-avatar";
import { listGroups, listPets } from "@/modules/pets/service";
import { loadAgenda } from "@/modules/reminders/agenda";
import { speciesOf } from "@/species/registry";
import { flagOnIn, hasPermission, moduleAccessIn } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Overview" };

type Props = PageProps<"/h/[householdId]/overview">;

/** How many pets, meals and reminders the overview shows before "View all". */
const SHOWN = 6;

export default function OverviewPage({ params }: Props) {
  return (
    <Suspense>
      <Overview params={params} />
    </Suspense>
  );
}

function ViewAll({ href }: { href: ReturnType<typeof householdPath> }) {
  return (
    <Link href={href} className="py-2 text-label-lg text-primary hover:underline">
      View all
    </Link>
  );
}

async function Overview({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId);
  const { household } = context;
  const open = (key: Parameters<typeof moduleAccessIn>[1]) => moduleAccessIn(context, key) === "open";
  const seesPets = open("pets");
  const canAddPet = seesPets && hasPermission(context, "pets.edit") && context.petScope.all;
  const today = dateIn(new Date(), household.timezone);
  const showWeights = open("health") && flagOnIn(context, "overview.weightTrends");
  const seesSpending = open("expenses") && canSeeExpenses(context);

  // Each section is read only when its module is open to this person.
  const [pets, groups, nutrition, agenda, health, spending] = await Promise.all([
    seesPets ? listPets(context) : [],
    seesPets && open("groups") ? listGroups(context) : [],
    open("nutrition") ? loadNutrition(context) : null,
    open("reminders") ? loadAgenda(context) : null,
    showWeights ? loadHealth(context) : null,
    seesSpending ? loadExpenses(context) : null,
  ]);
  const animals = [...pets.filter((pet) => pet.status === "ACTIVE"), ...groups.filter((group) => group.status === "ACTIVE")];
  const due = agenda ? agenda.items.filter((item) => item.dueOn <= today) : [];
  const upcoming = agenda ? agenda.items.filter((item) => item.dueOn <= addDays(today, 7)) : [];
  const fed = nutrition ? nutrition.meals.filter((meal) => meal.log).length : 0;
  const ownTotal = spending?.total.find((total) => total.currency === household.currency);
  const change = spending ? changeFromLastMonth(spending, household.currency) : null;
  const trends = health
    ? health.pets
        .filter((pet) => pet.status === "ACTIVE")
        .map((pet) => ({ pet, points: health.weights.filter((weight) => weight.petId === pet.id) }))
        .filter(({ points }) => points.length >= 2)
    : [];

  const stats: { label: string; value: ReactNode; note?: string }[] = [];
  if (seesPets) stats.push({ label: "Pets", value: animals.length, note: groups.length ? `${pets.filter((p) => p.status === "ACTIVE").length} pets, ${groups.filter((g) => g.status === "ACTIVE").length} groups` : animals.length ? "Not counting archived pets" : "None added yet" });
  if (nutrition) stats.push({ label: "Meals today", value: `${fed}/${nutrition.meals.length}`, note: nutrition.meals.length ? (fed === nutrition.meals.length ? "All given" : `${nutrition.meals.length - fed} still to give`) : "No feeding plans" });
  if (agenda) stats.push({ label: "Due today", value: due.length, note: due.some((item) => item.dueOn < today) ? "Some are overdue" : due.length ? "Nothing overdue" : "All done" });
  if (spending) stats.push({ label: "Spent this month", value: ownTotal ? formatMoney(ownTotal.minor, ownTotal.currency) : formatMoney(0, household.currency), note: change === null ? "No comparison with last month yet" : change === 0 ? "Same as last month" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than last month` });

  return (
    <Page
      title="Overview"
      actions={
        canAddPet && (
          <Button asChild className="hidden md:inline-flex">
            <Link href={householdPath(household.id, "pets/new")}>
              <Plus aria-hidden />
              Add New Pet
            </Link>
          </Button>
        )
      }
    >
      {stats.length > 0 && (
        <section aria-label="Household summary" className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
          {stats.map((stat) => <StatCard key={stat.label} {...stat} />)}
        </section>
      )}

      {seesPets && (
        <section aria-labelledby="your-pets" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 id="your-pets" className="font-headline text-headline-sm">Your pets</h2>
            {animals.length > 0 && <ViewAll href={householdPath(household.id, "pets")} />}
          </div>
          {animals.length === 0 ? (
            <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <h3 className="text-title-lg">Welcome to {household.name}</h3>
              <p className="max-w-md text-muted-foreground">
                {canAddPet ? "Add your first pet to start keeping meals, health and reminders in one place." : "No pets have been shared with you yet."}
              </p>
              {canAddPet && (
                <Button asChild>
                  <Link href={householdPath(household.id, "pets/new")}><Plus aria-hidden />Add a pet</Link>
                </Button>
              )}
            </Card>
          ) : (
            <ul aria-label="Your pets" className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
              {animals.slice(0, SHOWN).map((animal) => (
                <li key={animal.id}>
                  <Link
                    href={householdPath(household.id, `${animal.kind === "pet" ? "pets" : "groups"}/${animal.id}`)}
                    className="flex items-center gap-3 rounded-lg border bg-card p-3 transition-colors hover:bg-muted"
                  >
                    <PetAvatar species={animal.species} className="size-12 rounded-full" />
                    <div className="min-w-0">
                      <p className="truncate text-title-md">{animal.name}</p>
                      <p className="truncate text-body-sm text-muted-foreground">
                        {animal.kind === "pet"
                          ? [animal.breed || speciesOf(animal.species).label, formatAge(animal.birthDate, today, { approximate: animal.birthDateApproximate, short: true })].filter(Boolean).join(" • ")
                          : `${animal.count} ${speciesOf(animal.species).label.toLowerCase()}${animal.variety ? ` • ${animal.variety}` : ""}`}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {(nutrition || agenda) && (
        <section className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
          {nutrition && (
            <SectionCard title="Today's meals" action={<ViewAll href={householdPath(household.id, "nutrition")} />}>
              {nutrition.meals.length === 0 ? (
                <EmptyNote>No feeding plans yet.</EmptyNote>
              ) : (
                <ul aria-label="Today's meals" className="divide-y">
                  {nutrition.meals.slice(0, SHOWN).map((meal) => (
                    <li key={`${meal.planId}-${meal.time}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border border-outline",
                          meal.log && "border-transparent bg-success-container text-success-container-foreground",
                        )}
                      >
                        {meal.log && <Check className="size-3.5" aria-hidden />}
                        <span className="sr-only">{meal.log ? "Given" : "Not given yet"}</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-title-sm">{meal.subjectName}</p>
                        <p className="truncate text-body-sm text-muted-foreground">{meal.log ? `Fed by ${meal.log.by}` : `${meal.foodName} • ${meal.portion}`}</p>
                      </div>
                      <span className="font-mono text-mono-sm text-muted-foreground">{meal.time}</span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          )}

          {agenda && (
            <SectionCard title="Coming up" detail="Overdue and the next 7 days" action={<ViewAll href={householdPath(household.id, "reminders")} />}>
              {upcoming.length === 0 ? (
                <EmptyNote>Nothing due this week.</EmptyNote>
              ) : (
                <ul aria-label="Coming up" className="grid gap-2">
                  {upcoming.slice(0, SHOWN).map((item) => (
                    <li key={item.key} className="flex items-center justify-between gap-3 rounded-md bg-muted p-3">
                      <div className="min-w-0">
                        <p className="truncate text-title-sm">{item.title}</p>
                        {item.subjectName && <p className="truncate text-body-sm text-muted-foreground">{item.subjectName}</p>}
                      </div>
                      <Badge tone={item.dueOn < today ? "destructive" : item.dueOn === today ? "warning" : "neutral"}>{relativeDay(item.dueOn, today)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          )}
        </section>
      )}

      {trends.length > 0 && (
        <section aria-labelledby="weights" className="grid gap-3">
          <h2 id="weights" className="font-headline text-headline-sm">Weight trends</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {trends.map(({ pet, points }) => (
              <SectionCard key={pet.id} title={pet.name} detail={`${formatWeight(points.at(-1)!.grams)} now`}>
                <WeightChart points={points} />
              </SectionCard>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
