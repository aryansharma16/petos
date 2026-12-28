import { ArrowLeft, Menu, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { NavLink } from "@/components/layout/nav-link";
import { CountBadge, itemClass, SidebarFrame } from "@/components/layout/sidebar-parts";
import { SidebarUser } from "@/components/layout/sidebar-user";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { adminBadges } from "@/modules/admin/service";
import { allows, requireAdmin } from "@/server/access/require-admin";
import { ADMIN_MENU, type AdminMenuItem } from "./menu";

export const metadata: Metadata = { title: { default: "Admin", template: "%s — PetOS Admin" } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={<SidebarFrame />}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </div>
  );
}

/** The admin panel has its own menu. Every page checks its own permission as well. */
async function AdminShell({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  const badges = await adminBadges(user);
  const items = ADMIN_MENU.filter((item) => item.permission === null || allows(user, item.permission));
  const badgeFor = (item: AdminMenuItem) => (item.href === "/admin/password-requests" ? badges.passwordRequests : 0);

  return (
    <>
      <SidebarFrame>
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-center gap-2.5 lg:justify-start lg:px-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ShieldCheck className="size-4.5" aria-hidden />
            </span>
            <span className="hidden font-headline text-headline-sm lg:block">PetOS Admin</span>
          </div>
          <nav aria-label="Admin navigation" className="flex flex-col gap-0.5">
            {items.map((item) => (
              <NavLink key={item.href} href={item.href} exact={item.href === "/admin"} title={item.label} className={itemClass}>
                <item.icon aria-hidden />
                <span className="sr-only truncate lg:not-sr-only">{item.label}</span>
                <CountBadge count={badgeFor(item)} className="absolute -top-1 -right-1 lg:static lg:ml-auto" />
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-2 border-t pt-4">
          <Link href="/" title="Back to PetOS" className={itemClass}>
            <ArrowLeft aria-hidden />
            <span className="sr-only lg:not-sr-only">Back to PetOS</span>
          </Link>
          <div className="min-h-11 border-t pt-2">
            <SidebarUser />
          </div>
        </div>
      </SidebarFrame>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 items-center justify-between gap-2 border-b bg-sidebar px-2 md:hidden">
          <Link href="/" className="flex h-11 items-center gap-2 rounded-md px-2 text-label-lg text-muted-foreground hover:bg-accent">
            <ArrowLeft className="size-4" aria-hidden />
            PetOS
          </Link>
          <Dialog>
            <DialogTrigger className="relative flex h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-label-lg hover:bg-accent">
              <Menu className="size-5" aria-hidden />
              Admin menu
              <CountBadge count={badges.passwordRequests} />
            </DialogTrigger>
            <DialogContent title="Admin">
              <nav aria-label="Admin navigation" className="grid gap-1">
                {items.map((item) => (
                  <DialogClose asChild key={item.href}>
                    <NavLink
                      href={item.href}
                      exact={item.href === "/admin"}
                      className="flex h-11 items-center gap-3 rounded-md px-3 text-body-lg hover:bg-accent aria-[current=page]:bg-primary-tint aria-[current=page]:text-primary-tint-foreground [&_svg]:size-5"
                    >
                      <item.icon aria-hidden />
                      <span className="flex-1">{item.label}</span>
                      <CountBadge count={badgeFor(item)} />
                    </NavLink>
                  </DialogClose>
                ))}
              </nav>
            </DialogContent>
          </Dialog>
        </div>
        {children}
      </div>
    </>
  );
}
