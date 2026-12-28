import type { Metadata, Route } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/lib/dates";
import { LogOutButton } from "@/modules/accounts/components/log-out-button";
import { AcceptInvitation } from "@/modules/households/components/accept-invitation";
import { ROLE_INFO } from "@/modules/households/schema";
import { previewInvitation } from "@/modules/households/service";
import { getCurrentUser } from "@/server/auth/session";

// The address holds a secret, so it isn't passed to other sites or search engines.
export const metadata: Metadata = {
  title: "Invitation",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type Props = PageProps<"/invite/[token]">;

export default function InvitePage({ params }: Props) {
  return (
    <Suspense>
      <Invitation params={params} />
    </Suspense>
  );
}

async function Invitation({ params }: Pick<Props, "params">) {
  const { token } = await params;
  await connection(); // Whether the link still works depends on the time of the visit.
  const user = await getCurrentUser();
  const invitation = await previewInvitation(token, user);

  if (!invitation) {
    return (
      <div className="grid gap-5">
        <div>
          <h1 className="font-headline text-headline-lg">This link doesn&apos;t work</h1>
          <p className="mt-1 text-muted-foreground">
            It has expired, was cancelled or was already used. Ask the person who sent it for a new one.
          </p>
        </div>
        <Button asChild className="h-11">
          <Link href="/">Go to PetOS</Link>
        </Button>
      </div>
    );
  }

  const next = encodeURIComponent(`/invite/${token}`);
  const role = ROLE_INFO[invitation.role];
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="font-headline text-headline-lg break-words">Join {invitation.householdName}</h1>
        <p className="mt-1 text-muted-foreground">{invitation.inviterName} invited you to help care for their pets.</p>
      </div>
      <dl className="grid gap-3 rounded-md bg-muted p-4">
        <div>
          <dt className="text-label-md text-muted-foreground">Your role</dt>
          <dd>{role.label}</dd>
          <dd className="text-body-sm text-muted-foreground">{role.hint}</dd>
        </div>
        {invitation.accessEndsOn && (
          <div>
            <dt className="text-label-md text-muted-foreground">Last day of access</dt>
            <dd>{formatDate(invitation.accessEndsOn)}</dd>
          </div>
        )}
      </dl>
      {!user ? (
        <>
          <p>Use the email address this was sent for: <strong className="break-all">{invitation.emailHint}</strong></p>
          <div className="grid gap-2">
            <Button asChild className="h-11">
              <Link href={`/register?next=${next}` as Route}>Create an account</Link>
            </Button>
            <Button asChild variant="outline" className="h-11">
              <Link href={`/login?next=${next}` as Route}>I already have an account</Link>
            </Button>
          </div>
        </>
      ) : invitation.isForViewer ? (
        <AcceptInvitation token={token} />
      ) : (
        <>
          <Notice tone="warning">
            This invitation is for {invitation.emailHint}, but you&apos;re logged in as {user.email}. Log out, then open
            the link again with the right account.
          </Notice>
          <LogOutButton />
        </>
      )}
    </div>
  );
}
