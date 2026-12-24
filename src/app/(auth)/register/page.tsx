import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RegisterForm } from "@/modules/accounts/components/register-form";
import { LeaveIfLoggedIn } from "../leave-if-logged-in";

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
        <RegisterForm />
      </Suspense>
      <Link href="/login" className="py-2 text-label-lg text-primary hover:underline">I already have an account</Link>
    </div>
  );
}
