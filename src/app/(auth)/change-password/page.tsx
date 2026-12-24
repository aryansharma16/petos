import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangePasswordForm } from "@/modules/accounts/components/change-password-form";
import { LogOutButton } from "@/modules/accounts/components/log-out-button";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Change password" };

export default function ChangePasswordPage() {
  return (
    <div className="grid gap-5">
      <h1 className="font-headline text-headline-lg">Change password</h1>
      <Suspense>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  const user = await requireUser({ allowTemporaryPassword: true });
  return (
    <>
      <ChangePasswordForm temporary={user.mustChangePassword} />
      {user.mustChangePassword && <LogOutButton />}
    </>
  );
}
