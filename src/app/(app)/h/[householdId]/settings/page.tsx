import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Card } from "@/components/ui/card";
import { HouseholdForm } from "@/modules/households/components/household-form";
import { DeleteHousehold } from "@/modules/households/components/delete-household";
import { LeaveHousehold } from "@/modules/households/components/leave-household";
import { TransferOwnership } from "@/modules/households/components/transfer-ownership";
import { ROLE_INFO } from "@/modules/households/schema";
import { listMembers } from "@/modules/households/service";
import { requireHousehold } from "@/server/access/require-household";
import { hasPermission } from "@/server/access/household";

export const metadata: Metadata = { title: "Household settings" };

type Props = PageProps<"/h/[householdId]/settings">;

export default function SettingsPage({ params }: Props) {
  return (
    <Suspense>
      <Settings params={params} />
    </Suspense>
  );
}

async function Settings({ params }: Pick<Props, "params">) {
  const context = await requireHousehold((await params).householdId);
  const { household, role } = context;
  const { id, ...details } = household;
  // The browser may name zones differently, so the saved one is always in the list.
  const timezones = [...new Set([household.timezone, "UTC", ...Intl.supportedValuesOf("timeZone")])].sort();
  const candidates = hasPermission(context, "household.transfer")
    ? (await listMembers(context)).filter((member) => !member.isYou && !member.hasEnded)
    : [];

  return (
    <Page title="Household settings">
      <div className="grid w-full max-w-xl gap-4">
        <Card className="grid gap-4 p-5">
          <div>
            <h2 className="text-title-lg break-words">{household.name}</h2>
            <p className="text-body-sm text-muted-foreground">Your role: {ROLE_INFO[role].label}</p>
          </div>
          {hasPermission(context, "household.update") && <HouseholdForm householdId={id} details={details} timezones={timezones} />}
        </Card>
        {hasPermission(context, "household.transfer") ? (
          <Card className="grid gap-4 p-5">
            <div>
              <h2 className="text-title-lg">Hand over ownership</h2>
              <p className="text-body-sm text-muted-foreground">
                The new owner gets full control and you become a family admin. After that you can also leave.
              </p>
            </div>
            <TransferOwnership householdId={id} candidates={candidates.map((member) => ({ id: member.id, name: member.name, email: member.email }))} />
          </Card>
        ) : (
          <Card className="grid gap-4 p-5">
            <div>
              <h2 className="text-title-lg">Leave household</h2>
              <p className="text-body-sm text-muted-foreground">You&apos;ll need a new invitation to come back.</p>
            </div>
            <LeaveHousehold householdId={id} name={household.name} />
          </Card>
        )}
        {hasPermission(context, "household.delete") && (
          <Card className="grid gap-4 border-destructive/40 p-5">
            <div>
              <h2 className="text-title-lg">Delete household</h2>
              <p className="text-body-sm text-muted-foreground">
                Removes the household for everyone. To keep it going without you, hand it over instead.
              </p>
            </div>
            <DeleteHousehold householdId={id} name={household.name} />
          </Card>
        )}
      </div>
    </Page>
  );
}
