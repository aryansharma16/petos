import { Pencil } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatAge } from "@/lib/age";
import { dateIn, formatDate } from "@/lib/dates";
import { PetActions } from "@/modules/pets/components/pet-actions";
import { PetAvatar } from "@/modules/pets/components/pet-avatar";
import { BackLink, Facts } from "@/modules/pets/components/profile-parts";
import { archivedLabel, sexLabel, speciesLine } from "@/modules/pets/format";
import { getPet } from "@/modules/pets/service";
import { PetHealthCard } from "@/modules/health/components/pet-health-card";
import { petHealthSummary } from "@/modules/health/service";
import { FoundCard } from "@/modules/identity/components/found-card";
import { getFoundPage } from "@/modules/identity/service";
import { describeAttributes, speciesOf } from "@/species/registry";
import { hasPermission, moduleAccessIn } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Pet profile" };

type Props = PageProps<"/h/[householdId]/pets/[petId]">;

export default function PetPage({ params }: Props) {
  return (
    <Suspense>
      <Pet params={params} />
    </Suspense>
  );
}

async function Pet({ params }: Pick<Props, "params">) {
  const { householdId, petId } = await params;
  const context = await requireHousehold(householdId, "pets");
  const pet = await getPet(context, petId);
  if (!pet) notFound();
  const today = dateIn(new Date(), context.household.timezone);
  const age = formatAge(pet.birthDate, today, { approximate: pet.birthDateApproximate });
  const canEdit = hasPermission(context, "pets.edit");
  const canDelete = hasPermission(context, "pets.delete");
  const archived = pet.status === "ARCHIVED";
  const health = moduleAccessIn(context, "health") === "open" ? await petHealthSummary(context, pet) : null;
  // The QR code is managed by people who edit pets, and only for pets still with the household.
  const showFound = canEdit && !archived;
  const found = showFound ? await getFoundPage(context, pet.id) : null;
  const birthday = pet.birthDate && `${formatDate(pet.birthDate)}${pet.birthDateApproximate ? " (a guess)" : ""}`;

  return (
    <Page
      title={pet.name}
      actions={
        canEdit && (
          <Button asChild variant="outline">
            <Link href={householdPath(householdId, `pets/${pet.id}/edit`)}>
              <Pencil aria-hidden />
              Edit
            </Link>
          </Button>
        )
      }
    >
      <BackLink href={householdPath(householdId, "pets")}>My Pets</BackLink>
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <PetAvatar species={pet.species} className="size-20 rounded-full [&_svg]:size-10" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-lg break-words">{pet.name}</h2>
            {archived && <Badge tone="warning">{archivedLabel(pet.archivedReason)}</Badge>}
            {pet.microchip && <Badge>Chip {pet.microchip}</Badge>}
          </div>
          <p className="text-body-md text-muted-foreground">
            {[speciesLine(pet.species, pet.breed), sexLabel(pet.sex, pet.neutered), age].filter(Boolean).join(" • ")}
          </p>
          {archived && pet.archivedOn && (
            <p className="text-body-sm text-muted-foreground">Archived on {formatDate(pet.archivedOn)}</p>
          )}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="grid content-start gap-4 p-5 lg:col-span-2">
          <h3 className="text-title-lg">Profile</h3>
          <Facts
            items={[
              { label: "Birthday", value: birthday },
              { label: "Date you got them", value: pet.acquiredOn && formatDate(pet.acquiredOn) },
              { label: "Where from", value: pet.acquiredFrom },
              { label: "Microchip number", value: pet.microchip },
              ...describeAttributes(speciesOf(pet.species), pet.attributes),
            ]}
          />
          {pet.notes && (
            <div className="border-t pt-4">
              <h3 className="text-label-md text-muted-foreground">Notes</h3>
              <p className="text-body-md break-words whitespace-pre-line">{pet.notes}</p>
            </div>
          )}
        </Card>
        {(canEdit || canDelete) && (
          <Card className="grid content-start gap-3 p-5">
            <h3 className="text-title-lg">{archived ? "Archived" : "Manage"}</h3>
            <p className="text-body-sm text-muted-foreground">
              {archived
                ? "Restore to bring this pet back into everyday lists."
                : "Archive a pet who has passed away or been rehomed. Their records stay."}
            </p>
            <PetActions householdId={householdId} kind="pet" id={pet.id} name={pet.name} archived={archived} canEdit={canEdit} canDelete={canDelete} />
          </Card>
        )}
      </div>
      {showFound && <FoundCard householdId={householdId} petId={pet.id} petName={pet.name} settings={found} />}
      {health && (
        <PetHealthCard summary={health} today={today} href={`${householdPath(householdId, "health")}?pet=${pet.id}` as Route} />
      )}
    </Page>
  );
}
