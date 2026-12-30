import { Fish } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyNote } from "@/components/ui/stat-card";
import { formatDate, relativeDay } from "@/lib/dates";
import { DeleteHabitatButton, DeleteLogButton, HabitatDialog, MaintenanceDialog, ReadingDialog } from "@/modules/habitats/components/habitat-buttons";
import { HABITAT_TYPES, TASKS } from "@/modules/habitats/schema";
import { describeReading, loadHabitats, type HabitatItem, type LogItem } from "@/modules/habitats/service";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Habitats & Aquarium" };

type Props = PageProps<"/h/[householdId]/habitats">;

export default function HabitatsPage({ params }: Props) {
  return (
    <Suspense>
      <Habitats params={params} />
    </Suspense>
  );
}

const describe = (log: LogItem) => (log.kind === "READING" ? describeReading(log.values) : TASKS[log.task ?? "OTHER"]);

async function Habitats({ params }: Pick<Props, "params">) {
  const { householdId } = await params;
  const context = await requireHousehold(householdId, "habitats");
  const data = await loadHabitats(context);
  const canEdit = hasPermission(context, "pets.edit") && context.petScope.all;
  const canLog = hasPermission(context, "care.log");
  const blank = { name: "", type: "AQUARIUM", size: "", residents: [], notes: "" };
  const values = (habitat: HabitatItem) => ({
    name: habitat.name, type: habitat.type, size: habitat.size, notes: habitat.notes, residents: habitat.residents.map((r) => r.key),
  });

  return (
    <Page title="Habitats & Aquarium" actions={canEdit && <HabitatDialog householdId={householdId} residents={data.choices} values={blank} />}>
      {data.habitats.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <Fish className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No habitats yet</h2>
          <p className="max-w-md text-muted-foreground">
            Add a tank, terrarium, cage or hutch to keep its water readings, temperatures and cleaning in one place.
          </p>
        </Card>
      ) : (
        <ul aria-label="Habitats" className="grid gap-4 lg:grid-cols-2">
          {data.habitats.map((habitat) => (
            <li key={habitat.id}>
              <Card className="flex h-full flex-col gap-4 p-4 md:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-title-lg break-words">{habitat.name}</h2>
                    <p className="text-body-sm text-muted-foreground">{[HABITAT_TYPES[habitat.type], habitat.size].filter(Boolean).join(" • ")}</p>
                  </div>
                  {canEdit && (
                    <div className="flex shrink-0">
                      <HabitatDialog householdId={householdId} residents={data.choices} values={values(habitat)} id={habitat.id} />
                      <DeleteHabitatButton householdId={householdId} id={habitat.id} name={habitat.name} />
                    </div>
                  )}
                </div>

                {habitat.residents.length > 0 && (
                  <div className="flex flex-wrap gap-1" aria-label="Who lives here">
                    {habitat.residents.map((resident) => <Badge key={resident.key}>{resident.name}</Badge>)}
                  </div>
                )}

                <dl className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md bg-muted p-3">
                    <dt className="text-label-md text-muted-foreground">Latest readings</dt>
                    <dd className="text-body-md">
                      {habitat.latestReading ? (
                        <>
                          {describeReading(habitat.latestReading.values)}
                          <span className="block text-body-sm text-muted-foreground">{relativeDay(habitat.latestReading.date, data.today)}</span>
                        </>
                      ) : (
                        "None yet"
                      )}
                    </dd>
                  </div>
                  <div className="rounded-md bg-muted p-3">
                    <dt className="text-label-md text-muted-foreground">Last maintenance</dt>
                    <dd className="text-body-md">
                      {habitat.lastMaintenance ? (
                        <>
                          {describe(habitat.lastMaintenance)}
                          <span className="block text-body-sm text-muted-foreground">{relativeDay(habitat.lastMaintenance.date, data.today)}</span>
                        </>
                      ) : (
                        "None yet"
                      )}
                    </dd>
                  </div>
                </dl>

                {habitat.notes && <p className="text-body-sm text-muted-foreground break-words">{habitat.notes}</p>}

                {canLog && (
                  <div className="flex flex-wrap gap-2">
                    <ReadingDialog householdId={householdId} habitatId={habitat.id} name={habitat.name} type={habitat.type} today={data.today} />
                    <MaintenanceDialog householdId={householdId} habitatId={habitat.id} name={habitat.name} today={data.today} />
                  </div>
                )}

                {habitat.logs.length === 0 ? (
                  <EmptyNote>Nothing logged yet.</EmptyNote>
                ) : (
                  <details className="group">
                    <summary className="cursor-pointer py-2 text-label-lg text-primary">Recent log ({habitat.logs.length})</summary>
                    <ul aria-label={`${habitat.name} log`} className="divide-y">
                      {habitat.logs.map((log) => (
                        <li key={log.id} className="flex items-center justify-between gap-2 py-2">
                          <div className="min-w-0">
                            <p className="text-body-md break-words">{describe(log)}</p>
                            <p className="text-body-sm text-muted-foreground">
                              {[formatDate(log.date), log.time, `by ${log.loggedBy}`, log.notes].filter(Boolean).join(" • ")}
                            </p>
                          </div>
                          {log.canDelete && canLog && <DeleteLogButton householdId={householdId} id={log.id} name={`the entry from ${formatDate(log.date)}`} />}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
