import { Suspense } from "react";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { AppearanceSync } from "@/modules/accounts/components/appearance-sync";
import { getSavedAppearance } from "@/modules/accounts/service";
import { requireUser } from "@/server/auth/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      {/* Bottom padding keeps content clear of the phone navigation bar. */}
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <Suspense>
          <LoggedInOnly>{children}</LoggedInOnly>
        </Suspense>
      </div>
      <BottomNav />
    </div>
  );
}

/**
 * Keeps logged-out people off every page here. A layout doesn't run again when moving between
 * pages, so any page that shows private data must also call requireUser() itself.
 */
async function LoggedInOnly({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <AppearanceSync saved={await getSavedAppearance(user.id)} />
      {children}
    </>
  );
}
