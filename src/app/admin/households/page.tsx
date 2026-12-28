import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { HouseholdList } from "@/modules/admin/components/household-list";
import { Pager, pageNumber, SearchForm, text } from "@/modules/admin/components/search-form";
import { listHouseholdsForAdmin } from "@/modules/admin/service";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Households" };

type Props = PageProps<"/admin/households">;

export default function HouseholdsPage({ searchParams }: Props) {
  return (
    <Page title="Households">
      <Suspense>
        <Households searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function Households({ searchParams }: Pick<Props, "searchParams">) {
  const user = await requireAdmin("households.view");
  const params = await searchParams;
  const query = text(params.q);
  const page = pageNumber(params.page);
  const { households, hasMore } = await listHouseholdsForAdmin(user, { query, page });
  return (
    <>
      <p className="text-body-md text-muted-foreground">
        Names, members and counts only. Pets&apos; records and photos stay private to each household.
      </p>
      <SearchForm query={query} placeholder="Household name or id" />
      <HouseholdList households={households} />
      <Pager page={page} hasMore={hasMore} params={{ q: query }} />
    </>
  );
}
