import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Card } from "@/components/ui/card";
import { SettingsForm } from "@/modules/admin/components/settings-form";
import { getConfig } from "@/server/access/config";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Page title="Settings">
      <Suspense>
        <Settings />
      </Suspense>
    </Page>
  );
}

async function Settings() {
  await requireAdmin("settings.manage");
  const { registration } = await getConfig();
  return (
    <Card className="w-full max-w-xl p-5">
      <SettingsForm registration={registration} />
    </Card>
  );
}
