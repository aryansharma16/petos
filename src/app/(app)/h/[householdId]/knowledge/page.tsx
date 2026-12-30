import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Notice } from "@/components/ui/notice";
import { FoodSafetySearch } from "@/modules/knowledge/components/food-safety-search";
import { listPets } from "@/modules/pets/service";
import { requireHousehold } from "@/server/access/require-household";
import { isSpeciesKey } from "@/species/registry";

export const metadata: Metadata = { title: "Knowledge Hub" };

type Props = PageProps<"/h/[householdId]/knowledge">;

export default function KnowledgePage({ params }: Props) {
  return (
    <Suspense>
      <Knowledge params={params} />
    </Suspense>
  );
}

async function Knowledge({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId, "knowledge");
  // Starts on the household's own animal when they all share one species.
  const species = [...new Set((await listPets(context)).filter((pet) => pet.status === "ACTIVE").map((pet) => pet.species))];
  const initial = species.length === 1 && isSpeciesKey(species[0]) && species[0] !== "other" ? species[0] : "";

  return (
    <Page title="Knowledge Hub">
      <div className="grid gap-1">
        <h2 className="font-headline text-headline-sm">Food safety</h2>
        <p className="text-body-md text-muted-foreground">Which foods are dangerous, and which are fine in small amounts. Each answer links to its source.</p>
      </div>
      <Notice tone="warning">
        This is general guidance, not veterinary advice. If your pet has eaten something worrying, call your vet or an animal poison helpline straight away.
      </Notice>
      <FoodSafetySearch initialSpecies={initial} />
    </Page>
  );
}
