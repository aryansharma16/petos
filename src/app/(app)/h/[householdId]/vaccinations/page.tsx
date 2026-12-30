import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { EmptyNote, SectionCard } from "@/components/ui/stat-card";
import { blankValues } from "@/modules/health/form-values";
import { HealthDialog } from "@/modules/health/components/health-dialogs";
import { PetFilter, VaccinationList } from "@/modules/health/components/health-sections";
import { loadHealth } from "@/modules/health/service";
import { chosenPet, healthView } from "@/modules/health/view";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Vaccinations" };

type Props = PageProps<"/h/[householdId]/vaccinations">;

export default function VaccinationsPage({ params, searchParams }: Props) {
  return (
    <Suspense>
      <Vaccinations params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Vaccinations({ params, searchParams }: Props) {
  const { householdId } = await params;
  const { pet } = await searchParams;
  const context = await requireHousehold(householdId, "vaccinations");
  const health = await loadHealth(context, { petId: typeof pet === "string" ? pet : undefined });
  const petId = chosenPet(health, pet);
  if (pet !== undefined && !petId) notFound();
  const view = healthView(context, health, petId);
  const shownPets = health.pets.filter((p) => (petId ? p.id === petId : p.status === "ACTIVE" || health.vaccinations.some((d) => d.petId === p.id)));

  return (
    <Page
      title="Vaccinations"
      actions={
        view.canEdit &&
        health.pets.length > 0 && (
          <HealthDialog
            householdId={householdId}
            pets={view.pets}
            currency={view.currency}
            showCosts={view.showCosts}
            kind="vaccination"
            values={blankValues("vaccination", health.today, petId)}
            variant="primary"
          />
        )
      }
    >
      <PetFilter base={householdPath(householdId, "vaccinations")} pets={health.pets.filter((p) => p.status === "ACTIVE")} current={petId} />
      {shownPets.length === 0 && <EmptyNote>Add a pet to record their vaccinations.</EmptyNote>}
      {shownPets.map((p) => {
        const doses = health.vaccinations.filter((dose) => dose.petId === p.id);
        return (
          <SectionCard key={p.id} title={p.name} detail={`${doses.length} ${doses.length === 1 ? "dose" : "doses"} recorded`}>
            <VaccinationList view={{ ...view, petId: p.id }} doses={doses} />
          </SectionCard>
        );
      })}
    </Page>
  );
}
