import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { dateIn } from "@/lib/dates";
import { PetForm } from "@/modules/pets/components/pet-form";
import { BackLink } from "@/modules/pets/components/profile-parts";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Add a pet" };

type Props = PageProps<"/h/[householdId]/pets/new">;

export default function NewPetPage({ params }: Props) {
  return (
    <Suspense>
      <NewPet params={params} />
    </Suspense>
  );
}

async function NewPet({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId, "pets");
  if (!hasPermission(context, "pets.edit") || !context.petScope.all) notFound();
  const { id, timezone } = context.household;
  return (
    <Page title="Add a pet">
      <BackLink href={householdPath(id, "pets")}>My Pets</BackLink>
      <PetForm householdId={id} today={dateIn(new Date(), timezone)} requestId={randomUUID()} />
    </Page>
  );
}
