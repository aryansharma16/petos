import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { GroupForm } from "@/modules/pets/components/group-form";
import { BackLink } from "@/modules/pets/components/profile-parts";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Add a group" };

type Props = PageProps<"/h/[householdId]/groups/new">;

export default function NewGroupPage({ params }: Props) {
  return (
    <Suspense>
      <NewGroup params={params} />
    </Suspense>
  );
}

async function NewGroup({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId, "groups");
  if (!hasPermission(context, "pets.edit") || !context.petScope.all) notFound();
  const { id } = context.household;
  return (
    <Page title="Add a group">
      <BackLink href={householdPath(id, "groups")}>Pet Groups</BackLink>
      <GroupForm householdId={id} requestId={randomUUID()} />
    </Page>
  );
}
