import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate } from "@/lib/dates";
import { PetActions } from "@/modules/pets/components/pet-actions";
import { PetAvatar } from "@/modules/pets/components/pet-avatar";
import { BackLink, Facts } from "@/modules/pets/components/profile-parts";
import { formatCount, speciesLine } from "@/modules/pets/format";
import { getGroup } from "@/modules/pets/service";
import { describeAttributes, speciesOf } from "@/species/registry";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Pet group" };

type Props = PageProps<"/h/[householdId]/groups/[groupId]">;

export default function GroupPage({ params }: Props) {
  return (
    <Suspense>
      <Group params={params} />
    </Suspense>
  );
}

async function Group({ params }: Pick<Props, "params">) {
  const { householdId, groupId } = await params;
  const context = await requireHousehold(householdId, "groups");
  const group = await getGroup(context, groupId);
  if (!group) notFound();
  const canEdit = hasPermission(context, "pets.edit");
  const canDelete = hasPermission(context, "pets.delete");
  const archived = group.status === "ARCHIVED";
  const species = speciesOf(group.species);

  return (
    <Page
      title={group.name}
      actions={
        canEdit && (
          <Button asChild variant="outline">
            <Link href={householdPath(householdId, `groups/${group.id}/edit`)}>
              <Pencil aria-hidden />
              Edit
            </Link>
          </Button>
        )
      }
    >
      <BackLink href={householdPath(householdId, "groups")}>Pet Groups</BackLink>
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <PetAvatar species={group.species} className="size-20 rounded-full [&_svg]:size-10" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-lg break-words">{group.name}</h2>
            <Badge>Group • {formatCount(group.count)}</Badge>
            {archived && <Badge tone="warning">Archived</Badge>}
          </div>
          <p className="text-body-md text-muted-foreground">{speciesLine(group.species, group.variety)}</p>
          {archived && group.archivedOn && (
            <p className="text-body-sm text-muted-foreground">Archived on {formatDate(group.archivedOn)}</p>
          )}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="grid content-start gap-4 p-5 lg:col-span-2">
          <h3 className="text-title-lg">Profile</h3>
          <Facts
            items={[
              { label: "How many", value: formatCount(group.count) },
              { label: species.breedLabel, value: group.variety },
              ...describeAttributes(species, group.attributes),
            ]}
          />
          {group.notes && (
            <div className="border-t pt-4">
              <h3 className="text-label-md text-muted-foreground">Notes</h3>
              <p className="text-body-md break-words whitespace-pre-line">{group.notes}</p>
            </div>
          )}
        </Card>
        {(canEdit || canDelete) && (
          <Card className="grid content-start gap-3 p-5">
            <h3 className="text-title-lg">{archived ? "Archived" : "Manage"}</h3>
            <p className="text-body-sm text-muted-foreground">
              {archived ? "Restore to bring this group back into everyday lists." : "Archive a group you no longer keep. Its records stay."}
            </p>
            <PetActions householdId={householdId} kind="group" id={group.id} name={group.name} archived={archived} canEdit={canEdit} canDelete={canDelete} />
          </Card>
        )}
      </div>
    </Page>
  );
}
