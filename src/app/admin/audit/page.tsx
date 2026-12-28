import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AUDIT_AREAS, listAudit, type AuditArea } from "@/modules/admin/service";
import { requireAdmin } from "@/server/access/require-admin";

export const metadata: Metadata = { title: "Audit log" };

type Props = PageProps<"/admin/audit">;

export default function AuditPage({ searchParams }: Props) {
  return (
    <Page title="Audit log">
      <Suspense>
        <Audit searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

const isArea = (value: unknown): value is AuditArea => typeof value === "string" && Object.hasOwn(AUDIT_AREAS, value);
const isId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{24}$/.test(value);

async function Audit({ searchParams }: Pick<Props, "searchParams">) {
  await requireAdmin("audit.view");
  const params = await searchParams;
  const area = isArea(params.area) ? params.area : undefined;
  const before = isId(params.before) ? params.before : undefined;
  const { entries, hasMore } = await listAudit({ area, before });

  return (
    <>
      <form className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1.5">
          <span className="text-label-lg">Show</span>
          <select
            name="area"
            defaultValue={area ?? ""}
            className="h-11 cursor-pointer rounded-md border border-outline bg-card px-3 text-base md:text-body-md"
          >
            <option value="">Everything</option>
            {(Object.keys(AUDIT_AREAS) as AuditArea[]).map((key) => (
              <option key={key} value={key}>{AUDIT_AREAS[key]}</option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" className="h-11 pointer-coarse:h-11">Filter</Button>
      </form>
      <p className="text-body-sm text-muted-foreground">Entries are kept for 180 days.</p>
      {entries.length === 0 ? (
        <Card className="px-6 py-12 text-center text-muted-foreground">Nothing recorded.</Card>
      ) : (
        <Card className="divide-y overflow-hidden">
          {entries.map((entry) => (
            <article key={entry.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <p className="text-title-md">
                  {entry.summary}
                  {entry.target && <span className="font-normal text-muted-foreground"> · {entry.target}</span>}
                </p>
                <p className="text-body-sm break-words text-muted-foreground">
                  By {entry.actor}
                  {entry.household && <> · in {entry.household}</>}
                </p>
                {entry.details.length > 0 && (
                  <p className="font-mono text-mono-sm break-words text-muted-foreground">{entry.details.join(" · ")}</p>
                )}
              </div>
              <span className="shrink-0 text-body-sm text-muted-foreground">
                <LocalTime iso={entry.at} />
              </span>
            </article>
          ))}
        </Card>
      )}
      {hasMore && (
        <Button asChild variant="outline" className="justify-self-start">
          <a href={`?${new URLSearchParams({ ...(area && { area }), before: entries.at(-1)!.id })}`}>Older entries</a>
        </Button>
      )}
    </>
  );
}
