import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { listThemes } from "@/modules/admin/service";
import { requireUser } from "@/server/auth/session";
import { AppearanceForm } from "./appearance-form";

export const metadata: Metadata = { title: "Appearance" };

export default function AppearancePage() {
  return (
    <Page title="Appearance">
      <Suspense fallback={<AppearanceForm />}>
        <WithPublishedThemes />
      </Suspense>
    </Page>
  );
}

async function WithPublishedThemes() {
  await requireUser();
  return <AppearanceForm published={await listThemes()} />;
}
