import { Palette, PawPrint } from "lucide-react";
import { Suspense } from "react";
import { householdPath, HomeIcon, HOUSEHOLD_NAV, MAIN_NAV, PREVIEW_HOUSEHOLD } from "./navigation";
import { NavLink } from "./nav-link";
import { SidebarUser } from "./sidebar-user";

const itemClass =
  "flex h-9 items-center justify-center gap-2.5 rounded-md text-label-lg text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-accent-foreground aria-[current=page]:bg-primary-tint aria-[current=page]:text-primary-tint-foreground lg:h-8 pointer-coarse:h-11 lg:justify-start lg:px-2.5 [&_svg]:size-4.5 [&_svg]:shrink-0";

/** Icon rail on tablets, full sidebar on desktops, hidden on phones. */
export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-16 shrink-0 flex-col justify-between gap-4 overflow-y-auto border-r bg-sidebar p-2 md:flex lg:w-60 lg:p-4">
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-center gap-2.5 lg:justify-start lg:px-2">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <PawPrint className="size-4.5" aria-hidden />
          </span>
          <span className="hidden font-headline text-headline-sm lg:block">PetOS</span>
        </div>
        <nav aria-label="Main navigation" className="flex flex-col gap-0.5">
          {MAIN_NAV.map((item) => (
            <SidebarLink key={item.slug} href={householdPath(item.slug)} label={item.label}>
              <item.icon aria-hidden />
            </SidebarLink>
          ))}
        </nav>
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <div
          title={PREVIEW_HOUSEHOLD.name}
          className="flex items-center justify-center gap-2 rounded-md border bg-card px-2.5 py-2 lg:justify-start"
        >
          <HomeIcon className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="hidden truncate text-label-md lg:block">{PREVIEW_HOUSEHOLD.name}</span>
        </div>
        <nav aria-label="Account and household" className="flex flex-col gap-0.5">
          {HOUSEHOLD_NAV.map((item) => (
            <SidebarLink key={item.slug} href={householdPath(item.slug)} label={item.label}>
              <item.icon aria-hidden />
            </SidebarLink>
          ))}
          <SidebarLink href="/account/appearance" label="Appearance">
            <Palette aria-hidden />
          </SidebarLink>
        </nav>
        <div className="min-h-11 border-t pt-2">
          <Suspense>
            <SidebarUser />
          </Suspense>
        </div>
      </div>
    </aside>
  );
}

function SidebarLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <NavLink href={href} title={label} className={itemClass}>
      {children}
      <span className="sr-only truncate lg:not-sr-only">{label}</span>
    </NavLink>
  );
}
