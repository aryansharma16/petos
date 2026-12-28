import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { InviteButton } from "@/modules/households/components/invite-button";
import { InvitationList } from "@/modules/households/components/invitation-list";
import { MemberList } from "@/modules/households/components/member-list";
import { listInvitations, listMembers } from "@/modules/households/service";
import { petChoices } from "@/modules/pets/service";
import { requireHousehold } from "@/server/access/require-household";
import { hasPermission, moduleAccessIn } from "@/server/access/household";

export const metadata: Metadata = { title: "Family members" };

type Props = PageProps<"/h/[householdId]/members">;

export default function MembersPage({ params }: Props) {
  return (
    <Suspense>
      <Members params={params} />
    </Suspense>
  );
}

async function Members({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId);
  const { id } = context.household;
  const canManage = hasPermission(context, "members.manage");
  const seesPets = canManage && moduleAccessIn(context, "pets") !== "hidden";
  const [members, invitations, choices] = await Promise.all([
    listMembers(context),
    canManage ? listInvitations(context) : [],
    seesPets ? petChoices(context, { groups: moduleAccessIn(context, "groups") !== "hidden" }) : null,
  ]);

  return (
    <Page title="Family members" actions={canManage && <InviteButton householdId={id} choices={choices} />}>
      <MemberList householdId={id} members={members} canManage={canManage} choices={choices} />
      {invitations.length > 0 && <InvitationList householdId={id} invitations={invitations} />}
    </Page>
  );
}
