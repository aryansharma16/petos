import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Card } from "@/components/ui/card";
import { PermissionEditor } from "@/modules/admin/components/permission-editor";
import { permissionMatrix } from "@/modules/admin/service";
import { ROLE_INFO } from "@/modules/households/schema";
import {
  APP_PERMISSION_KEYS,
  APP_PERMISSIONS,
  APP_ROLE_INFO,
  EDITABLE_HOUSEHOLD_PERMISSIONS,
  HOUSEHOLD_PERMISSIONS,
  OWNER_ONLY,
} from "@/server/access/permissions";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Roles & permissions" };

export default function RolesPage() {
  return (
    <Page title="Roles & permissions">
      <Suspense>
        <Roles />
      </Suspense>
    </Page>
  );
}

async function Roles() {
  await requireAdmin("SUPER_ADMIN");
  const matrix = await permissionMatrix();
  const appOptions = APP_PERMISSION_KEYS.map((key) => ({ key, label: APP_PERMISSIONS[key] }));
  const householdOptions = EDITABLE_HOUSEHOLD_PERMISSIONS.map((key) => ({ key, label: HOUSEHOLD_PERMISSIONS[key] }));

  return (
    <>
      <section className="grid gap-3">
        <div>
          <h2 className="font-headline text-headline-sm">Platform roles</h2>
          <p className="text-body-md text-muted-foreground">
            Super admins always have every permission and are the only ones who change roles and permissions. Users have
            none. Changes apply on each person&apos;s next page.
          </p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {matrix.app.map((row) => (
            <PermissionEditor
              key={row.role}
              scope="app"
              role={row.role}
              label={APP_ROLE_INFO[row.role].label}
              hint={APP_ROLE_INFO[row.role].hint}
              options={appOptions}
              permissions={row.permissions}
              defaults={row.defaults}
            />
          ))}
        </div>
      </section>

      <section className="grid gap-3">
        <div>
          <h2 className="font-headline text-headline-sm">Household roles</h2>
          <p className="text-body-md text-muted-foreground">
            These apply in every household. Owners always have everything, and only owners can{" "}
            {OWNER_ONLY.map((key) => HOUSEHOLD_PERMISSIONS[key].toLowerCase()).join(" or ")}.
          </p>
        </div>
        {householdOptions.length === 0 ? (
          <Card className="p-5 text-muted-foreground">Nothing to change yet.</Card>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {matrix.household.map((row) => (
              <PermissionEditor
                key={row.role}
                scope="household"
                role={row.role}
                label={ROLE_INFO[row.role].label}
                hint={ROLE_INFO[row.role].hint}
                options={householdOptions}
                permissions={row.permissions}
                defaults={row.defaults}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
