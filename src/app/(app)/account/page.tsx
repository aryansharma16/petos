import { ChevronRight, House, KeyRound, Palette, ShieldCheck, type LucideIcon } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LogOutButton } from "@/modules/accounts/components/log-out-button";
import { ProfileForm } from "@/modules/accounts/components/profile-form";
import { APP_ROLE_INFO, isStaff } from "@/server/access/permissions";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <Page title="Account">
      <Suspense>
        <Account />
      </Suspense>
    </Page>
  );
}

async function Account() {
  const user = await requireUser();
  return (
    <div className="grid w-full max-w-xl gap-4">
      <Card className="grid gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-title-lg">Your details</h2>
            <p className="text-body-sm break-all text-muted-foreground">{user.email}</p>
          </div>
          {user.appRole !== "USER" && <Badge tone="primary">{APP_ROLE_INFO[user.appRole].label}</Badge>}
        </div>
        <ProfileForm name={user.name} />
      </Card>
      <Card className="divide-y overflow-hidden">
        <Row href="/account/appearance" icon={Palette} label="Appearance" />
        <Row href="/onboarding" icon={House} label="New household" />
        <Row href="/change-password" icon={KeyRound} label="Change password" />
        {isStaff(user) && (
          <Row href="/admin" icon={ShieldCheck} label="Admin panel" />
        )}
      </Card>
      <LogOutButton />
    </div>
  );
}

function Row({ href, icon: Icon, label }: { href: Route; icon: LucideIcon; label: string }) {
  return (
    <Link href={href} className="flex h-12 items-center gap-3 px-5 text-label-lg hover:bg-accent">
      <Icon className="size-4.5 text-muted-foreground" aria-hidden />
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
    </Link>
  );
}
