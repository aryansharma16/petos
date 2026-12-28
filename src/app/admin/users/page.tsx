import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Pager, pageNumber, SearchForm, text } from "@/modules/admin/components/search-form";
import { UserList } from "@/modules/admin/components/user-list";
import { listUsers } from "@/modules/admin/service";
import { APP_ROLE_INFO, APP_ROLES, type AppRole } from "@/server/access/permissions";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Users" };

type Props = PageProps<"/admin/users">;

export default function UsersPage({ searchParams }: Props) {
  return (
    <Page title="Users">
      <Suspense>
        <Users searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function Users({ searchParams }: Pick<Props, "searchParams">) {
  const user = await requireAdmin("users.view");
  const params = await searchParams;
  const query = text(params.q);
  const roleText = text(params.role);
  const role = (APP_ROLES as readonly string[]).includes(roleText) ? (roleText as AppRole) : undefined;
  const page = pageNumber(params.page);
  const { users, hasMore } = await listUsers(user, { query, role, page });

  return (
    <>
      <SearchForm query={query} placeholder="Name or email">
        <label className="grid gap-1.5">
          <span className="text-label-lg">Role</span>
          <select
            name="role"
            defaultValue={role ?? ""}
            className="h-11 cursor-pointer rounded-md border border-outline bg-card px-3 text-base md:text-body-md"
          >
            <option value="">All roles</option>
            {APP_ROLES.map((option) => (
              <option key={option} value={option}>{APP_ROLE_INFO[option].label}</option>
            ))}
          </select>
        </label>
      </SearchForm>
      <UserList users={users} />
      <Pager page={page} hasMore={hasMore} params={{ q: query, role: role ?? "" }} />
    </>
  );
}
