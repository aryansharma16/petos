"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LocalTime } from "@/components/local-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/lib/dates";
import { renewInvitation, revokeInvitation } from "../actions";
import { ROLE_INFO } from "../schema";
import type { listInvitations } from "../service";
import { InviteLink, type IssuedInvitation } from "./invite-link";

type Invitation = Awaited<ReturnType<typeof listInvitations>>[number];

export function InvitationList({ householdId, invitations }: { householdId: string; invitations: Invitation[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [issued, setIssued] = useState<IssuedInvitation | null>(null);
  const [error, setError] = useState<string | null>(null);

  function renew(invitationId: string) {
    start(async () => {
      const result = await renewInvitation(householdId, { invitationId });
      if (result.ok) setIssued(result.data);
      setError(result.ok ? null : result.error);
    });
  }

  function done() {
    setIssued(null);
    router.refresh();
  }

  return (
    <section className="grid gap-3">
      <h2 className="font-headline text-headline-sm">Waiting to join</h2>
      {error && <Notice tone="error">{error}</Notice>}
      <ul className="grid gap-3">
        {invitations.map((invitation) => (
          <li key={invitation.id}>
            <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-title-md break-all">{invitation.email}</h3>
                  <Badge>{ROLE_INFO[invitation.role].label}</Badge>
                  {invitation.hasExpired && <Badge tone="warning">Link expired</Badge>}
                </div>
                <p className="mt-1 text-body-sm text-muted-foreground">
                  {invitation.hasExpired ? "Link stopped working " : "Link works until "}
                  <LocalTime iso={invitation.expiresAt} />
                  {invitation.accessEndsOn && ` · Last day of access ${formatDate(invitation.accessEndsOn)}`}
                </p>
                {invitation.petNames && (
                  <p className="text-body-sm text-muted-foreground">
                    Will see only: {invitation.petNames.length ? invitation.petNames.join(", ") : "pets that were since deleted"}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button variant="outline" onClick={() => renew(invitation.id)} disabled={busy}>
                  New link
                </Button>
                <ConfirmDialog
                  trigger={<Button variant="ghost">Cancel invitation</Button>}
                  title="Cancel this invitation?"
                  description={`The link for ${invitation.email} will stop working.`}
                  confirmLabel="Cancel invitation"
                  action={() => revokeInvitation(householdId, { invitationId: invitation.id })}
                  onDone={() => router.refresh()}
                />
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <Dialog open={issued !== null}>{issued && <InviteLink invitation={issued} onDone={done} />}</Dialog>
    </section>
  );
}
