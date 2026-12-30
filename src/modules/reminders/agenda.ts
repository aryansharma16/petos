import "server-only";
import { addDays, dateIn } from "@/lib/dates";
import { dueMedications, dueUntil, dueVaccinations, loadHealth, type DueVaccination, type MedicationItem } from "@/modules/health/service";
import { listGroups, listPets } from "@/modules/pets/service";
import { moduleAccessIn, type HouseholdContext } from "@/server/access/household";
import { listReminders, type ReminderItem } from "./service";

/**
 * Everything due, from every source: reminders people added, vaccination boosters and today's
 * medication doses. Worked out when the page opens, so nothing depends on a scheduled job.
 */
export type AgendaItem =
  | { kind: "reminder"; key: string; dueOn: string; title: string; subjectName: string | null; reminder: ReminderItem }
  | { kind: "vaccination"; key: string; dueOn: string; title: string; subjectName: string; dose: DueVaccination }
  | { kind: "medication"; key: string; dueOn: string; title: string; subjectName: string; medication: MedicationItem };

export async function loadAgenda(context: HouseholdContext) {
  const today = dateIn(new Date(), context.household.timezone);
  const open = (key: Parameters<typeof moduleAccessIn>[1]) => moduleAccessIn(context, key) === "open";
  const healthOpen = open("health");
  const [reminders, pets, groups, health] = await Promise.all([
    listReminders(context),
    listPets(context),
    open("groups") ? listGroups(context) : [],
    healthOpen ? loadHealth(context) : null,
  ]);
  const names = new Map<string, string>([
    ...pets.map((pet) => [`pet:${pet.id}`, pet.name] as const),
    ...groups.map((group) => [`group:${group.id}`, group.name] as const),
  ]);

  const items: AgendaItem[] = reminders
    .filter((reminder) => reminder.status === "OPEN")
    .map((reminder) => ({
      kind: "reminder", key: `r:${reminder.id}`, dueOn: reminder.dueOn, title: reminder.title,
      subjectName: reminder.subject ? (names.get(reminder.subject) ?? null) : null, reminder,
    }));
  if (health && open("vaccinations")) {
    for (const dose of dueVaccinations(health, dueUntil(today))) {
      items.push({ kind: "vaccination", key: `v:${dose.id}`, dueOn: dose.dueOn, title: `${dose.vaccine} booster`, subjectName: dose.petName, dose });
    }
  }
  if (health) {
    for (const medication of dueMedications(health)) {
      items.push({ kind: "medication", key: `m:${medication.id}`, dueOn: today, title: `Give ${medication.name}`, subjectName: medication.petName, medication });
    }
  }
  items.sort((a, b) => a.dueOn.localeCompare(b.dueOn) || timeOf(a).localeCompare(timeOf(b)) || a.title.localeCompare(b.title));

  return {
    today,
    items,
    done: reminders.filter((reminder) => reminder.lastDone).sort((a, b) => b.lastDone!.at.localeCompare(a.lastDone!.at)),
    pets: pets.filter((pet) => pet.status === "ACTIVE"),
    groups: groups.filter((group) => group.status === "ACTIVE"),
    names,
    healthPets: health?.pets ?? [],
  };
}

const timeOf = (item: AgendaItem) => (item.kind === "reminder" && item.reminder.time) || "99:99";

export const AGENDA_GROUPS = ["Overdue", "Today", "Next 7 days", "Later"] as const;

/** Splits items into overdue, today, the coming week and later. Empty groups are left out. */
export function groupAgenda(items: AgendaItem[], today: string) {
  const week = addDays(today, 7);
  const groupOf = (item: AgendaItem) =>
    item.dueOn < today ? "Overdue" : item.dueOn === today ? "Today" : item.dueOn <= week ? "Next 7 days" : "Later";
  return AGENDA_GROUPS.map((name) => ({ name, items: items.filter((item) => groupOf(item) === name) })).filter(
    (group) => group.items.length > 0,
  );
}
