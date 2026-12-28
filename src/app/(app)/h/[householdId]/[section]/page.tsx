import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MAIN_NAV } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Card } from "@/components/ui/card";
import { requireHousehold } from "@/server/access/require-household";

const sections = MAIN_NAV.filter((item) => item.module !== null);

type Props = PageProps<"/h/[householdId]/[section]">;

/** Placeholder until each section's milestone replaces it with a real page. */
export default function SectionPage({ params }: Props) {
  return (
    <Suspense>
      <Section params={params} />
    </Suspense>
  );
}

async function Section({ params }: Pick<Props, "params">) {
  const { householdId, section } = await params;
  const item = sections.find(({ slug }) => slug === section);
  // Checking the household first means outsiders learn nothing, not even which sections exist.
  await requireHousehold(householdId);
  if (!item) notFound();
  await requireHousehold(householdId, item.module);

  return (
    <Page title={item.label}>
      <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
          <item.icon className="size-6" aria-hidden />
        </span>
        <h2 className="font-headline text-headline-sm">{item.label} isn&apos;t built yet</h2>
        <p className="text-muted-foreground">It arrives in milestone {item.milestone}.</p>
      </Card>
    </Page>
  );
}
