import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LogOutButton } from "@/modules/accounts/components/log-out-button";
import { CreateHouseholdForm } from "@/modules/households/components/create-household-form";
import { listHouseholds } from "@/modules/households/service";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "New household" };

/** The first step after registering, and also where people add another household. */
export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}

async function Onboarding() {
  const user = await requireUser();
  const isFirst = (await listHouseholds(user)).length === 0;
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="font-headline text-headline-lg">{isFirst ? "Set up your household" : "New household"}</h1>
        <p className="mt-1 text-muted-foreground">
          Your pets and their records live in a household. You can invite others to it later.
        </p>
      </div>
      <CreateHouseholdForm requestId={randomUUID()} />
      {isFirst ? (
        <div className="grid gap-3 border-t pt-5">
          <p className="text-body-sm text-muted-foreground">
            Joining someone else&apos;s household? Open the invitation link they sent you instead.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <LogOutButton />
            <Link href="/account" className="py-2 text-label-lg text-primary hover:underline">Account</Link>
          </div>
        </div>
      ) : (
        <Link href="/" className="py-2 text-label-lg text-primary hover:underline">Cancel</Link>
      )}
    </div>
  );
}
