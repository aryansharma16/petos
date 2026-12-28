import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { PasswordRequests } from "@/modules/accounts/components/password-requests";
import { listPasswordRequests } from "@/modules/accounts/service";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Password requests" };

export default function PasswordRequestsPage() {
  return (
    <Page title="Password requests">
      <Suspense>
        <Requests />
      </Suspense>
    </Page>
  );
}

async function Requests() {
  const user = await requireAdmin("users.issueTemporaryPassword");
  return <PasswordRequests requests={await listPasswordRequests(user)} />;
}
