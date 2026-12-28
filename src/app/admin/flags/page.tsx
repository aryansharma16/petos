import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { FlagList } from "@/modules/admin/components/flag-list";
import { listFlags } from "@/modules/admin/service";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Feature flags" };

export default function FlagsPage() {
  return (
    <Page title="Feature flags">
      <Suspense>
        <Flags />
      </Suspense>
    </Page>
  );
}

async function Flags() {
  await requireAdmin("flags.manage");
  return (
    <>
      <p className="max-w-3xl text-body-md text-muted-foreground">
        Flags switch smaller features within a module. They are checked in this order: the module must be open, then
        “always off”, then “always on” for the person, their household or their role, and finally the default.
      </p>
      <FlagList flags={await listFlags()} />
    </>
  );
}
