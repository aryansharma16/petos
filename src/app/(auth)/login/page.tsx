import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/modules/accounts/components/login-form";
import { LinkWithNext } from "../link-with-next";
import { LeaveIfLoggedIn } from "../leave-if-logged-in";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <div className="grid gap-5">
      <Suspense>
        <LeaveIfLoggedIn />
      </Suspense>
      <div>
        <h1 className="font-headline text-headline-lg">Log in</h1>
        <p className="mt-1 text-muted-foreground">Welcome back.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
      <div className="flex flex-wrap justify-between gap-x-4">
        <Suspense>
          <LinkWithNext href="/register">Create an account</LinkWithNext>
        </Suspense>
        <Link href="/forgot-password" className="py-2 text-label-lg text-primary hover:underline">Forgot password?</Link>
      </div>
    </div>
  );
}
