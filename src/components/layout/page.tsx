import type { ReactNode } from "react";
import { ModeToggle } from "./mode-toggle";

/** Header and content area shared by every signed-in page. */
export function Page({
  title,
  detail,
  actions,
  children,
}: {
  title: string;
  detail?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-4 md:h-16 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate font-headline text-headline-md">{title}</h1>
          {detail}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          <ModeToggle />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 md:p-8">
        {children}
      </main>
    </>
  );
}
