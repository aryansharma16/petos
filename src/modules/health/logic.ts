/** Rules about vaccinations and medications. Pure, so pages, reminders and tests share them. */
import { addDays, daysBetween } from "@/lib/dates";
import { nextOccurrence } from "@/lib/repeat";
import type { Frequency } from "./schema";

/** How far ahead a dose counts as "due soon". */
export const DUE_SOON_DAYS = 30;

/** Doses of the same vaccine for the same pet belong together however the name was typed. */
export const vaccineKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export type VaccineStatus = "OVERDUE" | "DUE_SOON" | "CURRENT" | "NO_BOOSTER" | "REPLACED";

export const VACCINE_STATUS_LABELS: Record<VaccineStatus, string> = {
  OVERDUE: "Overdue",
  DUE_SOON: "Due soon",
  CURRENT: "Current",
  NO_BOOSTER: "No booster set",
  REPLACED: "Earlier dose",
};

type Dose = { id: string; petId: string; vaccine: string; givenOn: string; nextDueOn: string | null };

/**
 * The status of every dose. Only the latest dose of each vaccine for each pet counts; earlier
 * ones are history. A later dose given before the due date still replaces the earlier one.
 */
export function vaccineStatuses<T extends Dose>(doses: T[], today: string): (T & { status: VaccineStatus })[] {
  const latest = new Map<string, T>();
  for (const dose of doses) {
    const key = `${dose.petId}:${vaccineKey(dose.vaccine)}`;
    const current = latest.get(key);
    if (!current || dose.givenOn > current.givenOn || (dose.givenOn === current.givenOn && dose.id > current.id)) {
      latest.set(key, dose);
    }
  }
  const latestIds = new Set([...latest.values()].map((dose) => dose.id));
  return doses.map((dose) => ({ ...dose, status: statusOf(dose, latestIds.has(dose.id), today) }));
}

function statusOf(dose: Dose, isLatest: boolean, today: string): VaccineStatus {
  if (!isLatest) return "REPLACED";
  if (!dose.nextDueOn) return "NO_BOOSTER";
  if (dose.nextDueOn < today) return "OVERDUE";
  if (dose.nextDueOn <= addDays(today, DUE_SOON_DAYS)) return "DUE_SOON";
  return "CURRENT";
}

export const DOSES_PER_DAY: Partial<Record<Frequency, number>> = { ONCE_DAILY: 1, TWICE_DAILY: 2, THREE_TIMES_DAILY: 3 };

export type MedicationState =
  | { active: false; reason: "NOT_STARTED" | "FINISHED" }
  | { active: true; due: boolean; givenToday: number; perDay: number | null; nextOn: string | null };

/**
 * Whether a medication is being taken and whether a dose is due today. `lastGivenOn` and
 * `givenToday` come from the logs, as dates in the household's timezone.
 */
export function medicationState(
  medication: { frequency: Frequency; startOn: string; endOn: string | null },
  logs: { lastGivenOn: string | null; givenToday: number },
  today: string,
): MedicationState {
  if (medication.startOn > today) return { active: false, reason: "NOT_STARTED" };
  if (medication.endOn && medication.endOn < today) return { active: false, reason: "FINISHED" };
  const { frequency } = medication;
  const { lastGivenOn, givenToday } = logs;
  const perDay = DOSES_PER_DAY[frequency] ?? null;
  if (perDay) return { active: true, due: givenToday < perDay, givenToday, perDay, nextOn: today };
  if (frequency === "AS_NEEDED") return { active: true, due: false, givenToday, perDay: null, nextOn: null };
  // Weekly and monthly doses follow the last one given, or the first day when none has been.
  const repeat = frequency === "WEEKLY" ? "WEEKLY" : "MONTHLY";
  const nextOn = lastGivenOn ? (nextOccurrence(lastGivenOn, repeat, lastGivenOn) as string) : medication.startOn;
  return { active: true, due: daysBetween(nextOn, today) >= 0, givenToday, perDay: null, nextOn };
}
