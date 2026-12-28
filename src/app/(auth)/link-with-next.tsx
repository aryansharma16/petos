"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/** Keeps where the person was going when they switch between logging in and registering. */
export function LinkWithNext({ href, children }: { href: "/login" | "/register"; children: string }) {
  const next = useSearchParams().get("next");
  return (
    <Link
      href={next ? `${href}?next=${encodeURIComponent(next)}` : href}
      className="py-2 text-label-lg text-primary hover:underline"
    >
      {children}
    </Link>
  );
}
