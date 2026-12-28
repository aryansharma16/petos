import { Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { moduleAccessIn } from "@/server/access/household";
import { isModuleKey, MODULES } from "@/server/access/modules";
import { requireHousehold } from "@/server/access/require-household";
import { moduleState } from "@/server/access/resolve";

export const metadata: Metadata = { title: "Under maintenance" };

type Props = PageProps<"/h/[householdId]/maintenance">;

/** Where pages of a module under maintenance send people. */
export default function MaintenancePage({ params, searchParams }: Props) {
  return (
    <Suspense>
      <Maintenance params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Maintenance({ params, searchParams }: Props) {
  const context = await requireHousehold((await params).householdId);
  const key = (await searchParams).module;
  if (typeof key !== "string" || !isModuleKey(key)) notFound();
  // Only say "maintenance" about modules that really are; others stay unknown.
  if (moduleAccessIn(context, key) === "hidden" || moduleState(context.config, key) !== "MAINTENANCE") notFound();
  const label = MODULES[key].label;

  return (
    <Page title={label}>
      <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-warning-container text-warning-container-foreground">
          <Wrench className="size-6" aria-hidden />
        </span>
        <h2 className="font-headline text-headline-sm">{label} is under maintenance</h2>
        <p className="max-w-md text-muted-foreground">
          It&apos;s being worked on and will be back soon. Nothing you saved is lost.
        </p>
        <Button asChild variant="outline">
          <Link href={householdPath(context.household.id, "overview")}>Back to the overview</Link>
        </Button>
      </Card>
    </Page>
  );
}
