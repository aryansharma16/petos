import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ForgotPasswordForm } from "@/modules/accounts/components/forgot-password-form";
import { LeaveIfLoggedIn } from "../leave-if-logged-in";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="grid gap-5">
      <Suspense>
        <LeaveIfLoggedIn />
      </Suspense>
      <div>
        <h1 className="font-headline text-headline-lg">Forgot password</h1>
        <p className="mt-1 text-muted-foreground">The administrator will give you a temporary password.</p>
      </div>
      <Suspense>
        <ForgotPasswordForm />
      </Suspense>
      <Link href="/login" className="py-2 text-label-lg text-primary hover:underline">Back to log in</Link>
    </div>
  );
}
