import type { ReactNode } from "react";

/** Shared by the app's sidebar and the admin panel's. No "use client", so server pages can use it too. */
export const itemClass =
  "relative flex h-9 items-center justify-center gap-2.5 rounded-md text-label-lg text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-accent-foreground aria-[current=page]:bg-primary-tint aria-[current=page]:text-primary-tint-foreground lg:h-8 pointer-coarse:h-11 lg:justify-start lg:px-2.5 [&_svg]:size-4.5 [&_svg]:shrink-0";

/** Also shown empty while the page loads, so the content doesn't jump sideways. */
export function SidebarFrame({ children }: { children?: ReactNode }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-16 shrink-0 flex-col justify-between gap-4 overflow-y-auto border-r bg-sidebar p-2 md:flex lg:w-60 lg:p-4">
      {children}
    </aside>
  );
}

/** A small count, such as waiting password requests. */
export function CountBadge({ count, className = "" }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-label-md text-destructive-foreground tabular-nums ${className}`}
    >
      {count > 99 ? "99+" : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}
