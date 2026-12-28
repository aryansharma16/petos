import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/modules/accounts/components/register-form";
import { LinkWithNext } from "../link-with-next";
import { LeaveIfLoggedIn } from "../leave-if-logged-in";
import { RegistrationNotice } from "./registration-notice";

export const metadata: Metadata = { title: "Create your account" };

export default function RegisterPage() {
  return (
    <div className="grid gap-5">
      <Suspense>
        <LeaveIfLoggedIn />
      </Suspense>
      <div>
        <h1 className="font-headline text-headline-lg">Create your account</h1>
        <p className="mt-1 text-muted-foreground">Keep every pet’s care in one place.</p>
      </div>
      <Suspense>
        <RegistrationNotice />
      </Suspense>
      <Suspense>
        <RegisterForm />
      </Suspense>
      <Suspense>
        <LinkWithNext href="/login">I already have an account</LinkWithNext>
      </Suspense>
    </div>
  );
}
