import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { DeveloperAccess } from "@/modules/admin/components/developer-access";
import { listUsers } from "@/modules/admin/service";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Developer access" };

export default function DevelopersPage() {
  return (
    <Page title="Developer access">
      <Suspense>
        <Developers />
      </Suspense>
    </Page>
  );
}

async function Developers() {
  const user = await requireAdmin("SUPER_ADMIN");
  const { users } = await listUsers(user, { role: "DEVELOPER" });
  return (
    <>
      <p className="max-w-3xl text-body-md text-muted-foreground">
        Developers see modules that are “In development” and every beta module. They get no admin permissions unless you
        give them some under Roles &amp; permissions.
      </p>
      <DeveloperAccess developers={users.map(({ id, name, email }) => ({ id, name, email }))} />
    </>
  );
}
