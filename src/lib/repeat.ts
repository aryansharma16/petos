/** Repeating dates for reminders. Pure, so the server, the browser and tests share it. */
import { addDays } from "./dates";

export const REPEATS = {
  NONE: "Doesn't repeat",
  DAILY: "Every day",
  WEEKLY: "Every week",
  MONTHLY: "Every month",
  YEARLY: "Every year",
} as const;
export type Repeat = keyof typeof REPEATS;

const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

/** The `count`th repeat after `anchor`. Months keep the anchor's day where they can: 31 Jan, 28 Feb, 31 Mar. */
function occurrence(anchor: string, repeat: Exclude<Repeat, "NONE">, count: number) {
  if (repeat === "DAILY") return addDays(anchor, count);
  if (repeat === "WEEKLY") return addDays(anchor, count * 7);
  const [year, month, day] = anchor.split("-").map(Number);
  const months = (month - 1) + count * (repeat === "MONTHLY" ? 1 : 12);
  const y = year + Math.floor(months / 12);
  const m = months % 12;
  const d = Math.min(day, daysIn(y, m));
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * The first repeat of `anchor` that is later than `after`, counted from the anchor so dates never
 * drift. Null when it doesn't repeat.
 */
export function nextOccurrence(anchor: string, repeat: Repeat, after: string): string | null {
  if (repeat === "NONE") return null;
  // Jump close to the answer first, so a daily reminder years old doesn't loop thousands of times.
  const [ay, am, ad] = anchor.split("-").map(Number);
  const [by, bm, bd] = after.split("-").map(Number);
  const days = Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
  const months = (by - ay) * 12 + (bm - am);
  const estimate = { DAILY: days, WEEKLY: Math.floor(days / 7), MONTHLY: months, YEARLY: by - ay }[repeat];
  let count = Math.max(1, estimate - 1);
  while (occurrence(anchor, repeat, count) <= after) count += 1;
  return occurrence(anchor, repeat, count);
}
