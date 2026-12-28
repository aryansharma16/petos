import { PawPrint, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dateIn } from "@/lib/dates";
import { PetBrowser } from "@/modules/pets/components/pet-browser";
import { listGroups, listPets } from "@/modules/pets/service";
import { hasPermission, moduleAccessIn } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "My Pets" };

type Props = PageProps<"/h/[householdId]/pets">;

export default function PetsPage({ params }: Props) {
  return (
    <Suspense>
      <Pets params={params} />
    </Suspense>
  );
}

async function Pets({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId, "pets");
  const { id, timezone } = context.household;
  const groupsOpen = moduleAccessIn(context, "groups") === "open";
  const [pets, groups] = await Promise.all([listPets(context), groupsOpen ? listGroups(context) : null]);
  // Someone limited to chosen pets couldn't see a pet they added.
  const canAdd = hasPermission(context, "pets.edit") && context.petScope.all;
  const active = [...pets, ...(groups ?? [])].filter((item) => item.status === "ACTIVE").length;

  return (
    <Page
      title="My Pets"
      detail={<Badge tone="primary" className="hidden sm:inline-flex">{active} active</Badge>}
      actions={
        canAdd && (
          <Button asChild>
            <Link href={householdPath(id, "pets/new")}>
              <Plus aria-hidden />
              Add pet
            </Link>
          </Button>
        )
      }
    >
      {pets.length + (groups?.length ?? 0) === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <PawPrint className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No pets yet</h2>
          <p className="max-w-md text-muted-foreground">
            {canAdd
              ? "Add each pet with their own profile. For animals kept together, such as a tank of fish, add a group."
              : "Pets appear here once someone in the household adds them."}
          </p>
          {canAdd && (
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href={householdPath(id, "pets/new")}>Add a pet</Link>
              </Button>
              {groupsOpen && (
                <Button asChild variant="outline">
                  <Link href={householdPath(id, "groups/new")}>Add a group</Link>
                </Button>
              )}
            </div>
          )}
        </Card>
      ) : (
        <PetBrowser householdId={id} pets={pets} groups={groups} today={dateIn(new Date(), timezone)} />
      )}
    </Page>
  );
}
