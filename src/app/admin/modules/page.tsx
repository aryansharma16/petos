import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { ModuleList } from "@/modules/admin/components/module-list";
import { listModules } from "@/modules/admin/service";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Modules" };

export default function ModulesPage() {
  return (
    <Page title="Modules">
      <Suspense>
        <Modules />
      </Suspense>
    </Page>
  );
}

async function Modules() {
  await requireAdmin("modules.manage");
  return (
    <>
      <p className="max-w-3xl text-body-md text-muted-foreground">
        Turning a module off hides its menu items and pages and refuses its actions. Modules that aren&apos;t built yet
        start “In development”, so only developers and super admins see them. Accounts, households and this panel can&apos;t
        be turned off. Other servers pick up changes within about ten seconds.
      </p>
      <ModuleList modules={await listModules()} />
    </>
  );
}
