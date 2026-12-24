import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { PasswordRequests } from "@/modules/accounts/components/password-requests";
import { listPasswordRequests } from "@/modules/accounts/service";
import { can } from "@/server/access/permissions";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Admin" };

/** Milestone 3 gives the admin area its own menu; until then this page stands alone. */
export default function PasswordRequestsPage() {
  return (
    <Suspense>
      <Requests />
    </Suspense>
  );
}

async function Requests() {
  const user = await requireUser();
  if (!can(user, "users.issueTemporaryPassword")) notFound();
  return (
    <div className="flex min-h-dvh flex-col">
      <Page
        title="Password requests"
        actions={
          <Button asChild variant="ghost">
            <Link href="/account">
              <ArrowLeft aria-hidden />
              Back
            </Link>
          </Button>
        }
      >
        <PasswordRequests requests={await listPasswordRequests(user)} />
      </Page>
    </div>
  );
}
