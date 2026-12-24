import { getCurrentUser } from "@/server/auth/session";
import { NavLink } from "./nav-link";

export async function SidebarUser() {
  const user = await getCurrentUser();
  if (!user) return null;
  const initials = user.name.split(/\s+/).slice(0, 2).map((word) => [...word][0]).join("").toUpperCase();
  return (
    <NavLink
      href="/account"
      title="Account"
      className="flex h-11 items-center justify-center gap-2.5 rounded-md hover:bg-accent lg:justify-start lg:px-2"
    >
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary-container text-label-md text-secondary-container-foreground">
        {initials}
      </span>
      <span className="sr-only min-w-0 lg:not-sr-only">
        <span className="block truncate text-title-sm">{user.name}</span>
        <span className="block truncate text-label-md text-muted-foreground">Account</span>
      </span>
    </NavLink>
  );
}
