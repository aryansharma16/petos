/** Ages from plain `YYYY-MM-DD` dates; see src/lib/dates.ts. Pass "today" in the household's timezone. */

/** Whole months from one date to another, or null when the first is later. */
export function monthsBetween(from: string, to: string) {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const months = (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0);
  return months < 0 ? null : months;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * "3 yrs 4 mos", or "3 yrs" when `short`. Approximate birthdays start with "About".
 * Null without a birthday, or when it is in the future.
 */
export function formatAge(birthDate: string | null, today: string, { approximate = false, short = false } = {}) {
  if (!birthDate) return null;
  const months = monthsBetween(birthDate, today);
  if (months === null) return null;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  let text: string;
  if (months === 0) text = "Under 1 mo";
  else if (years === 0) text = plural(rest, "mo", "mos");
  else if (short || rest === 0) text = plural(years, "yr", "yrs");
  else text = `${plural(years, "yr", "yrs")} ${plural(rest, "mo", "mos")}`;
  return approximate ? `About ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;
}
