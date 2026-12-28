import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { dateIn } from "@/lib/dates";
import { PetForm } from "@/modules/pets/components/pet-form";
import { BackLink } from "@/modules/pets/components/profile-parts";
import { getPet } from "@/modules/pets/service";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Edit pet" };

type Props = PageProps<"/h/[householdId]/pets/[petId]/edit">;

export default function EditPetPage({ params }: Props) {
  return (
    <Suspense>
      <EditPet params={params} />
    </Suspense>
  );
}

async function EditPet({ params }: Pick<Props, "params">) {
  const { householdId, petId } = await params;
  const context = await requireHousehold(householdId, "pets");
  const pet = await getPet(context, petId);
  if (!pet || !hasPermission(context, "pets.edit")) notFound();
  return (
    <Page title={`Edit ${pet.name}`}>
      <BackLink href={householdPath(householdId, `pets/${pet.id}`)}>{pet.name}</BackLink>
      <PetForm householdId={householdId} today={dateIn(new Date(), context.household.timezone)} pet={pet} />
    </Page>
  );
}
