import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { GroupForm } from "@/modules/pets/components/group-form";
import { BackLink } from "@/modules/pets/components/profile-parts";
import { getGroup } from "@/modules/pets/service";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Edit group" };

type Props = PageProps<"/h/[householdId]/groups/[groupId]/edit">;

export default function EditGroupPage({ params }: Props) {
  return (
    <Suspense>
      <EditGroup params={params} />
    </Suspense>
  );
}

async function EditGroup({ params }: Pick<Props, "params">) {
  const { householdId, groupId } = await params;
  const context = await requireHousehold(householdId, "groups");
  const group = await getGroup(context, groupId);
  if (!group || !hasPermission(context, "pets.edit")) notFound();
  return (
    <Page title={`Edit ${group.name}`}>
      <BackLink href={householdPath(householdId, `groups/${group.id}`)}>{group.name}</BackLink>
      <GroupForm householdId={householdId} group={group} />
    </Page>
  );
}
