import { Footprints } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Card } from "@/components/ui/card";
import { EmptyNote, SectionCard } from "@/components/ui/stat-card";
import { formatDate, relativeDay } from "@/lib/dates";
import { ActivityDialog, DeleteActivityButton } from "@/modules/activities/components/activity-buttons";
import { ACTIVITY_TYPES, formatDistance, formatMinutes } from "@/modules/activities/schema";
import { ACTIVITY_DAYS, loadActivities, type ActivityItem } from "@/modules/activities/service";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Daily Activities" };

type Props = PageProps<"/h/[householdId]/activities">;

export default function ActivitiesPage({ params }: Props) {
  return (
    <Suspense>
      <Activities params={params} />
    </Suspense>
  );
}

const values = (item: ActivityItem) => ({
  subject: item.subject, type: item.type, date: item.date, time: item.time,
  minutes: item.minutes === null ? "" : String(item.minutes),
  distance: item.distanceM === null ? "" : String(item.distanceM / 1000),
  notes: item.notes,
});

async function Activities({ params }: Pick<Props, "params">) {
  const { householdId } = await params;
  const context = await requireHousehold(householdId, "activities");
  const data = await loadActivities(context);
  const canLog = hasPermission(context, "care.log") && data.subjects.length > 0;
  const blank = { subject: data.subjects.length === 1 ? data.subjects[0].value : "", type: "WALK", date: data.today, time: "", minutes: "", distance: "", notes: "" };

  if (data.subjects.length === 0 && data.items.length === 0) {
    return (
      <Page title="Daily Activities">
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <Footprints className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No pets yet</h2>
          <p className="max-w-md text-muted-foreground">Walks, play and grooming are logged for a pet or group. Add one first.</p>
        </Card>
      </Page>
    );
  }

  // Newest first, grouped by day.
  const days = new Map<string, ActivityItem[]>();
  for (const item of data.items) days.set(item.date, [...(days.get(item.date) ?? []), item]);

  return (
    <Page title="Daily Activities" actions={canLog && <ActivityDialog householdId={householdId} subjects={data.subjects} values={blank} />}>
      <section aria-labelledby="week" className="grid gap-3">
        <h2 id="week" className="text-title-lg">The last 7 days</h2>
        <ul aria-label="The last 7 days" className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {data.week.map((subject) => (
            <li key={subject.subject}>
              <Card className="flex h-full flex-col gap-1 p-4">
                <h3 className="truncate text-title-md">{subject.name}</h3>
                <p className="font-headline text-headline-sm tabular-nums">{subject.count === 0 ? "Nothing" : `${subject.count} ${subject.count === 1 ? "activity" : "activities"}`}</p>
                {subject.minutes > 0 && <p className="text-body-sm text-muted-foreground">{formatMinutes(subject.minutes)} in all</p>}
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <SectionCard title="Activity log" detail={`The last ${ACTIVITY_DAYS} days`}>
        {days.size === 0 ? (
          <EmptyNote>Nothing logged yet.</EmptyNote>
        ) : (
          <div className="grid gap-5">
            {[...days].map(([date, items]) => (
              <section key={date} aria-label={formatDate(date)} className="grid gap-1">
                <h3 className="text-label-lg text-muted-foreground">
                  {relativeDay(date, data.today)} • {formatDate(date)}
                </h3>
                <ul className="divide-y">
                  {items.map((item) => {
                    const name = `${item.subjectName}'s ${ACTIVITY_TYPES[item.type].toLowerCase()}`;
                    return (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
                        <div className="min-w-0 flex-1 basis-60">
                          <p className="text-title-md break-words">
                            {ACTIVITY_TYPES[item.type]} <span className="font-normal text-muted-foreground">• {item.subjectName}</span>
                          </p>
                          <p className="text-body-sm text-muted-foreground">
                            {[
                              item.time,
                              item.minutes !== null && formatMinutes(item.minutes),
                              item.distanceM !== null && formatDistance(item.distanceM),
                              `by ${item.loggedBy}`,
                            ].filter(Boolean).join(" • ")}
                          </p>
                          {item.notes && <p className="text-body-sm break-words">{item.notes}</p>}
                        </div>
                        {item.canChange && hasPermission(context, "care.log") && (
                          <div className="flex shrink-0">
                            <ActivityDialog householdId={householdId} subjects={data.subjects} values={values(item)} id={item.id} />
                            <DeleteActivityButton householdId={householdId} id={item.id} name={name} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </SectionCard>
    </Page>
  );
}
