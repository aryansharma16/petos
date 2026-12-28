import type { Metadata, Route } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Card } from "@/components/ui/card";
import { overview } from "@/modules/admin/service";
import { REGISTRATION_MODES } from "@/server/access/modules";
import { allows, requireAdmin } from "@/server/access/require-admin";
import { ADMIN_MENU } from "./menu";

export const metadata: Metadata = { title: "Overview" };

export default function AdminOverviewPage() {
  return (
    <Page title="Platform administration">
      <Suspense>
        <Overview />
      </Suspense>
    </Page>
  );
}

async function Overview() {
  const user = await requireAdmin();
  const stats = await overview(user);
  const { modules } = stats;
  const tiles = [
    stats.users !== null && { label: "Accounts", value: stats.users, note: "Everyone who has signed up", href: "/admin/users" },
    stats.households !== null && { label: "Active households", value: stats.households, note: "Not counting suspended ones", href: "/admin/households" },
    {
      label: "Modules open to everyone",
      value: `${modules.active} / ${modules.total}`,
      note: `${modules.beta} beta · ${modules.devOnly} in development · ${modules.maintenance} maintenance`,
      href: allows(user, "modules.manage") ? "/admin/modules" : null,
    },
    stats.passwordRequests !== null && { label: "Password requests", value: stats.passwordRequests, note: "Waiting for you", href: "/admin/password-requests" },
  ].filter((tile) => tile !== false);
  const shortcuts = ADMIN_MENU.filter((item) => item.href !== "/admin" && (item.permission === null || allows(user, item.permission)));

  return (
    <>
      <section aria-label="Platform summary" className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {tiles.map((tile) => {
          const body = (
            <>
              <span className="text-label-md text-muted-foreground">{tile.label}</span>
              <span className="font-headline text-headline-lg tabular-nums">{tile.value}</span>
              <span className="text-body-sm text-muted-foreground">{tile.note}</span>
            </>
          );
          return tile.href ? (
            <Link key={tile.label} href={tile.href as Route} className="rounded-lg focus-visible:outline-2 focus-visible:outline-primary">
              <Card className="flex h-full flex-col gap-1 p-4 transition-colors hover:bg-accent md:p-5">{body}</Card>
            </Link>
          ) : (
            <Card key={tile.label} className="flex flex-col gap-1 p-4 md:p-5">{body}</Card>
          );
        })}
      </section>
      <Card className="grid gap-1 p-5">
        <h2 className="text-title-lg">Registration</h2>
        <p className="text-body-md text-muted-foreground">{REGISTRATION_MODES[stats.registration]}.</p>
      </Card>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shortcuts.map((item) => (
          <Link
            key={item.href}
            href={item.href as Route}
            className="flex h-12 items-center gap-3 rounded-lg border bg-card px-4 text-label-lg hover:bg-accent [&_svg]:size-4.5 [&_svg]:text-muted-foreground"
          >
            <item.icon aria-hidden />
            {item.label}
          </Link>
        ))}
      </section>
    </>
  );
}
