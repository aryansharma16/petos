/** Plain dates are `YYYY-MM-DD` text with no time or timezone; see "Modelling rules" in docs/PLAN.md. */

/** How far ahead of UTC a timezone is at one moment, in milliseconds. */
function offsetAt(instant: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  const wallClock = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return wallClock - Math.floor(instant / 1000) * 1000;
}

/** The moment a day is over in a timezone, which is midnight at the start of the next day. */
export function endOfDay(date: string, timeZone: string) {
  const [year, month, day] = date.split("-").map(Number);
  const midnight = Date.UTC(year, month - 1, day + 1);
  // The offset is needed at the answer itself, so guess once and correct for clock changes.
  const guess = midnight - offsetAt(midnight, timeZone);
  return new Date(midnight - offsetAt(guess, timeZone));
}

/** The date in a timezone at one moment. */
export function dateIn(instant: Date, timeZone: string) {
  const day = new Date(instant.getTime() + offsetAt(instant.getTime(), timeZone));
  return day.toISOString().slice(0, 10);
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(date));
}
