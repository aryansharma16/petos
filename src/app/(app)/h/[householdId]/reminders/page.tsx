import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { LocalTime } from "@/components/local-time";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SectionCard } from "@/components/ui/stat-card";
import { formatDate, relativeDay } from "@/lib/dates";
import { REPEATS } from "@/lib/repeat";
import { blankValues } from "@/modules/health/form-values";
import { GiveButton, HealthDialog } from "@/modules/health/components/health-dialogs";
import { groupAgenda, loadAgenda, type AgendaItem } from "@/modules/reminders/agenda";
import { DeleteReminderButton, DoneButton, ReminderDialog, type Choice } from "@/modules/reminders/components/reminder-buttons";
import { assignableMembers } from "@/modules/reminders/service";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Reminders" };

type Props = PageProps<"/h/[householdId]/reminders">;

export default function RemindersPage({ params }: Props) {
  return (
    <Suspense>
      <Reminders params={params} />
    </Suspense>
  );
}

async function Reminders({ params }: Pick<Props, "params">) {
  const { householdId } = await params;
  const context = await requireHousehold(householdId, "reminders");
  const canEdit = hasPermission(context, "reminders.edit");
  const [agenda, members] = await Promise.all([loadAgenda(context), canEdit ? assignableMembers(context) : []]);
  const subjects: Choice[] = [
    ...agenda.pets.map((pet) => ({ value: `pet:${pet.id}`, label: pet.name })),
    ...agenda.groups.map((group) => ({ value: `group:${group.id}`, label: `${group.name} (group)` })),
  ];
  const choices = {
    householdId,
    subjects,
    householdWide: context.petScope.all,
    members: members.map((member) => ({ value: member.userId, label: member.name })),
  };
  const can = {
    edit: canEdit,
    log: hasPermission(context, "care.log"),
    health: hasPermission(context, "health.edit"),
  };
  const healthPets = agenda.healthPets.map((pet) => ({ id: pet.id, name: pet.name }));
  const groups = groupAgenda(agenda.items, agenda.today);
  const blank = { title: "", dueOn: agenda.today, time: "", repeat: "NONE", subject: "", assigneeId: "", notes: "" };
  const canAdd = canEdit && (context.petScope.all || subjects.length > 0);

  function actions(item: AgendaItem) {
    switch (item.kind) {
      case "reminder":
        return (
          <>
            {can.log && <DoneButton householdId={householdId} id={item.reminder.id} dueOn={item.reminder.dueOn} title={item.title} />}
            {can.edit && (
              <>
                <ReminderDialog {...choices} id={item.reminder.id} values={valuesOf(item.reminder)} />
                <DeleteReminderButton householdId={householdId} id={item.reminder.id} title={item.title} />
              </>
            )}
          </>
        );
      case "vaccination":
        return (
          can.health && (
            <HealthDialog
              householdId={householdId}
              pets={healthPets}
              currency={context.household.currency}
              showCosts={false}
              kind="vaccination"
              label="Record dose"
              values={{ ...blankValues("vaccination", agenda.today, item.dose.petId), vaccine: item.dose.vaccine }}
            />
          )
        );
      case "medication":
        return can.log && <GiveButton householdId={householdId} medicationId={item.medication.id} name={item.medication.name} />;
    }
  }

  return (
    <Page title="Reminders" actions={canAdd && <ReminderDialog {...choices} values={blank} />}>
      {groups.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <Bell className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">Nothing due</h2>
          <p className="max-w-md text-muted-foreground">
            Reminders you add appear here, together with vaccination boosters due in the next 30 days and today&apos;s medication doses.
          </p>
        </Card>
      ) : (
        groups.map((group) => (
          <SectionCard key={group.name} title={group.name} detail={`${group.items.length} ${group.items.length === 1 ? "item" : "items"}`}>
            <ul aria-label={group.name} className="divide-y">
              {group.items.map((item) => (
                <li key={item.key} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1 basis-60">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-title-md break-words">{item.title}</p>
                      {item.kind === "vaccination" && <Badge tone="info">Vaccination</Badge>}
                      {item.kind === "medication" && <Badge tone="info">Medication</Badge>}
                    </div>
                    <p className="text-body-sm text-muted-foreground">{details(item, agenda.today).join(" • ")}</p>
                    {item.kind === "reminder" && item.reminder.notes && (
                      <p className="text-body-sm break-words whitespace-pre-line">{item.reminder.notes}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-start gap-1">{actions(item)}</div>
                </li>
              ))}
            </ul>
          </SectionCard>
        ))
      )}

      {agenda.done.length > 0 && (
        <SectionCard title="Done recently" detail="The last 7 days">
          <ul aria-label="Done recently" className="divide-y">
            {agenda.done.map((reminder) => (
              <li key={reminder.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                <span className="text-body-md">{reminder.title}</span>
                <span className="text-body-sm text-muted-foreground">
                  <LocalTime iso={reminder.lastDone!.at} /> by {reminder.lastDone!.by}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </Page>
  );
}

function details(item: AgendaItem, today: string) {
  const when = item.dueOn === today ? "Today" : `${formatDate(item.dueOn)} (${relativeDay(item.dueOn, today).toLowerCase()})`;
  const parts = [item.subjectName, when];
  if (item.kind === "reminder") {
    const { time, repeat, assigneeName } = item.reminder;
    parts.push(time || null, repeat !== "NONE" ? REPEATS[repeat] : null, assigneeName ? `For ${assigneeName}` : null);
  }
  if (item.kind === "medication") {
    const { state, dose } = item.medication;
    parts.push(dose || null, state.active && state.perDay ? `${state.givenToday} of ${state.perDay} given` : null);
  }
  return parts.filter(Boolean) as string[];
}

function valuesOf(reminder: Extract<AgendaItem, { kind: "reminder" }>["reminder"]) {
  const { title, dueOn, time, repeat, subject, assigneeId, notes } = reminder;
  return { title, dueOn, time, repeat, subject, assigneeId, notes };
}
