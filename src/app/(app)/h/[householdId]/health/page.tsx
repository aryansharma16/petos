import { HeartPulse } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionCard, StatCard } from "@/components/ui/stat-card";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { blankValues } from "@/modules/health/form-values";
import { HealthDialog } from "@/modules/health/components/health-dialogs";
import {
  MedicationList,
  PetFilter,
  RecordList,
  VaccinationList,
  VisitList,
  WeightSection,
} from "@/modules/health/components/health-sections";
import { formatWeight } from "@/modules/health/schema";
import { loadHealth, spendIn } from "@/modules/health/service";
import { chosenPet, healthView } from "@/modules/health/view";
import { hasPermission, moduleAccessIn } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Healthcare" };

type Props = PageProps<"/h/[householdId]/health">;

export default function HealthPage({ params, searchParams }: Props) {
  return (
    <Suspense>
      <Health params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Health({ params, searchParams }: Props) {
  const { householdId } = await params;
  const { pet } = await searchParams;
  const context = await requireHousehold(householdId, "health");
  const health = await loadHealth(context, { petId: typeof pet === "string" ? pet : undefined });
  const petId = chosenPet(health, pet);
  if (pet !== undefined && !petId) notFound();

  const view = healthView(context, health, petId);
  const vaccinationsOpen = moduleAccessIn(context, "vaccinations") === "open";
  const activePets = health.pets.filter((p) => p.status === "ACTIVE");
  const base = householdPath(householdId, "health");
  const title = petId ? `Healthcare: ${view.petNames[petId]}` : "Healthcare";

  if (health.pets.length === 0) {
    return (
      <Page title="Healthcare">
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <HeartPulse className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No pets yet</h2>
          <p className="max-w-md text-muted-foreground">Health records belong to a pet. Add a pet first.</p>
          {hasPermission(context, "pets.edit") && context.petScope.all && (
            <Button asChild>
              <Link href={householdPath(householdId, "pets/new")}>Add a pet</Link>
            </Button>
          )}
        </Card>
      </Page>
    );
  }

  const latestDoses = health.vaccinations
    .filter((dose) => dose.status !== "REPLACED")
    .sort((a, b) => (a.nextDueOn ?? "9999").localeCompare(b.nextDueOn ?? "9999"));
  const due = latestDoses.filter((dose) => dose.status === "OVERDUE" || dose.status === "DUE_SOON");
  const overdue = due.filter((dose) => dose.status === "OVERDUE").length;
  const active = health.medications.filter((medication) => medication.state.active);
  const year = health.today.slice(0, 4);
  const visitsThisYear = health.visits.filter((visit) => visit.date.startsWith(year));
  const spend = spendIn(health.visits, year);
  const allergies = health.records.filter((record) => record.type === "ALLERGY");
  const blank = (kind: Parameters<typeof blankValues>[0]) => blankValues(kind, health.today, petId);
  const dialog = { householdId, pets: view.pets, currency: view.currency, showCosts: view.showCosts };

  return (
    <Page title={title}>
      <PetFilter base={base} pets={activePets} current={petId} />

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {vaccinationsOpen && (
          <StatCard
            label="Vaccinations due"
            value={due.length}
            note={overdue ? `${overdue} overdue` : due[0] ? `Next: ${formatDate(due[0].nextDueOn!)}` : "Nothing in the next 30 days"}
          />
        )}
        <StatCard label="Active medications" value={active.length} note={active.map((m) => m.name).join(", ") || "None"} />
        <StatCard
          label={`Vet visits (${year})`}
          value={visitsThisYear.length}
          note={health.visits[0] ? `Last: ${formatDate(health.visits[0].date)}` : "None recorded"}
        />
        {view.showCosts ? (
          <StatCard
            label={`Vet spend (${year})`}
            value={spend.length ? spend.map((total) => formatMoney(total.minor, total.currency)).join(" + ") : formatMoney(0, view.currency)}
            note="From recorded visits"
          />
        ) : (
          <StatCard label="Allergies" value={allergies.length} note={allergies.map((a) => a.title).join(", ") || "None recorded"} />
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {vaccinationsOpen && (
          <SectionCard
            title="Vaccinations"
            detail="Latest dose of each vaccine"
            action={
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="ghost">
                  <Link href={petId ? (`${householdPath(householdId, "vaccinations")}?pet=${petId}` as never) : householdPath(householdId, "vaccinations")}>All</Link>
                </Button>
                {view.canEdit && <HealthDialog {...dialog} kind="vaccination" values={blank("vaccination")} />}
              </div>
            }
          >
            <VaccinationList view={view} doses={latestDoses} limit={6} />
          </SectionCard>
        )}
        <SectionCard
          title="Medications"
          detail={view.canLog ? "Press Given after each dose" : undefined}
          action={view.canEdit && <HealthDialog {...dialog} kind="medication" values={blank("medication")} />}
        >
          <MedicationList view={view} medications={health.medications} />
        </SectionCard>
      </div>

      <SectionCard
        title="Vet visits"
        detail={health.visits.length >= 100 ? "The latest 100" : undefined}
        action={view.canEdit && <HealthDialog {...dialog} kind="visit" values={blank("visit")} />}
      >
        <VisitList view={view} visits={health.visits} />
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Allergies, conditions and notes"
          action={view.canEdit && <HealthDialog {...dialog} kind="record" values={blank("record")} />}
        >
          <RecordList view={view} records={health.records} />
        </SectionCard>
        {petId ? (
          <WeightSection view={view} weights={health.weights} />
        ) : (
          <SectionCard title="Latest weights" detail="Choose a pet above to see their weight over time">
            <ul aria-label="Latest weights" className="divide-y">
              {activePets.map((p) => {
                const latest = health.weights.filter((w) => w.petId === p.id).at(-1);
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <Link href={`${base}?pet=${p.id}` as never} className="text-title-md hover:underline">{p.name}</Link>
                    <span className="text-body-md text-muted-foreground tabular-nums">
                      {latest ? `${formatWeight(latest.grams)} • ${formatDate(latest.measuredOn)}` : "Not recorded"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </SectionCard>
        )}
      </div>
    </Page>
  );
}
