"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentProps } from "react";

/** `exact` marks it only on its own path, not on the pages below it. */
type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string; exact?: boolean };

function ActiveLink({ href, exact, ...props }: Props) {
  const pathname = usePathname();
  const active = pathname === href || (!exact && pathname.startsWith(`${href}/`));
  return <Link href={href as Route} aria-current={active ? "page" : undefined} {...props} />;
}

/** Marks itself with aria-current="page"; style it with the `aria-[current=page]:` variant. */
export function NavLink(props: Props) {
  const { exact, ...plain } = props;
  void exact;
  // The path isn't known while a dynamic route is prerendered, so show a plain link first.
  return (
    <Suspense fallback={<Link {...plain} href={props.href as Route} />}>
      <ActiveLink {...props} />
    </Suspense>
  );
}
