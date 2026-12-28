import { cookies } from "next/headers";
import { Suspense } from "react";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { SidebarFrame } from "@/components/layout/sidebar-parts";
import { SidebarUser } from "@/components/layout/sidebar-user";
import { AppearanceSync } from "@/modules/accounts/components/appearance-sync";
import { getSavedAppearance } from "@/modules/accounts/service";
import { adminBadges } from "@/modules/admin/service";
import { HouseholdProvider } from "@/modules/households/components/household-provider";
import { LAST_HOUSEHOLD_COOKIE } from "@/modules/households/last-household";
import { listHouseholds } from "@/modules/households/service";
import { isStaff } from "@/server/access/permissions";
import { requireUser } from "@/server/auth/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={<SidebarFrame />}>
        <LoggedInOnly>{children}</LoggedInOnly>
      </Suspense>
    </div>
  );
}

/**
 * Keeps logged-out people off every page here. A layout doesn't run again when moving between
 * pages, so any page that shows private data must also call requireUser() itself.
 */
async function LoggedInOnly({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [appearance, households, cookieStore, badges] = await Promise.all([
    getSavedAppearance(user.id),
    listHouseholds(user),
    cookies(),
    isStaff(user) ? adminBadges(user) : null,
  ]);
  const adminBadge = badges && badges.passwordRequests;
  return (
    <HouseholdProvider households={households} lastUsedId={cookieStore.get(LAST_HOUSEHOLD_COOKIE)?.value}>
      <AppearanceSync saved={appearance} />
      <Sidebar user={<SidebarUser />} adminBadge={adminBadge} />
      {/* Bottom padding keeps content clear of the phone navigation bar. */}
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </div>
      <BottomNav adminBadge={adminBadge} />
    </HouseholdProvider>
  );
}
