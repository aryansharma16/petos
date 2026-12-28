"use client";

import { Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocalTime } from "@/components/local-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ROLE_INFO } from "@/modules/households/schema";
import { setHouseholdStatus } from "../actions";
import type { listHouseholdsForAdmin } from "../service";

type Household = Awaited<ReturnType<typeof listHouseholdsForAdmin>>["households"][number];

/** Names, members and counts only. Admins never see pets' records or photos. */
export function HouseholdList({ households }: { households: Household[] }) {
  const router = useRouter();
  if (households.length === 0) {
    return <Card className="px-6 py-12 text-center text-muted-foreground">No households match.</Card>;
  }
  return (
    <ul className="grid gap-3">
      {households.map((household) => (
        <li key={household.id}>
          <Card className="grid gap-3 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-title-lg break-words">{household.name}</h2>
                  <Badge>{household.type === "FAMILY" ? "Family" : "Individual"}</Badge>
                  {household.status === "SUSPENDED" && <Badge tone="destructive">Suspended</Badge>}
                </div>
                <p className="text-body-sm text-muted-foreground">
                  {household.members.length} {household.members.length === 1 ? "member" : "members"} · Created{" "}
                  <LocalTime iso={household.createdAt} dateOnly />
                </p>
                <CopyId id={household.id} />
              </div>
              {household.canSuspend &&
                (household.status === "SUSPENDED" ? (
                  <ConfirmDialog
                    trigger={<Button variant="outline" className="self-start">Restore</Button>}
                    title={`Restore ${household.name}?`}
                    description="Its members can open it again."
                    confirmLabel="Restore"
                    action={() => setHouseholdStatus({ householdId: household.id, status: "ACTIVE" })}
                    onDone={() => router.refresh()}
                  />
                ) : (
                  <ConfirmDialog
                    trigger={<Button variant="ghost" className="self-start text-destructive">Suspend</Button>}
                    title={`Suspend ${household.name}?`}
                    description="Nobody can open it or join it until it is restored. Nothing in it is deleted."
                    confirmLabel="Suspend"
                    action={() => setHouseholdStatus({ householdId: household.id, status: "SUSPENDED" })}
                    onDone={() => router.refresh()}
                  />
                ))}
            </div>
            <details className="group rounded-md border">
              <summary className="flex min-h-11 cursor-pointer items-center px-3 text-label-lg">Members</summary>
              <ul className="divide-y border-t">
                {household.members.map((member, index) => (
                  <li key={index} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0">
                      <span className="block text-body-md">{member.name}</span>
                      {member.email && <span className="block text-body-sm break-all text-muted-foreground">{member.email}</span>}
                    </span>
                    <Badge tone={member.role === "OWNER" ? "primary" : "neutral"}>{ROLE_INFO[member.role].label}</Badge>
                  </li>
                ))}
              </ul>
            </details>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** Ids are what modules and flags use to pick households. */
function CopyId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(id).then(() => setCopied(true), () => undefined)}
      className="mt-1 inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded font-mono text-mono-sm text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
      title="Copy id"
    >
      {id}
      {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span className="sr-only">{copied ? "Copied" : "Copy id"}</span>
    </button>
  );
}
