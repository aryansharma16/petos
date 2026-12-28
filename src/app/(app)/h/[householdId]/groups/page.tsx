import { Plus, Shapes } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dateIn } from "@/lib/dates";
import { PetBrowser } from "@/modules/pets/components/pet-browser";
import { listGroups } from "@/modules/pets/service";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Pet Groups" };

type Props = PageProps<"/h/[householdId]/groups">;

export default function GroupsPage({ params }: Props) {
  return (
    <Suspense>
      <Groups params={params} />
    </Suspense>
  );
}

async function Groups({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId, "groups");
  const { id, timezone } = context.household;
  const groups = await listGroups(context);
  const canAdd = hasPermission(context, "pets.edit") && context.petScope.all;
  const addButton = (label: string) => (
    <Button asChild>
      <Link href={householdPath(id, "groups/new")}>
        <Plus aria-hidden />
        {label}
      </Link>
    </Button>
  );

  return (
    <Page title="Pet Groups" actions={canAdd && addButton("Add group")}>
      {groups.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <Shapes className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No groups yet</h2>
          <p className="max-w-md text-muted-foreground">
            A group is several animals cared for together, such as a tank of fish or a flock of hens, with one shared profile.
          </p>
          {canAdd && addButton("Add a group")}
        </Card>
      ) : (
        <PetBrowser householdId={id} pets={[]} groups={groups} kindFilter={false} today={dateIn(new Date(), timezone)} />
      )}
    </Page>
  );
}
