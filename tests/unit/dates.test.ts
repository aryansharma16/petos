import { describe, expect, it } from "vitest";
import { dateIn, endOfDay, formatDate } from "@/lib/dates";

describe("endOfDay", () => {
  it.each([
    ["2026-12-31", "UTC", "2027-01-01T00:00:00.000Z"],
    ["2026-12-31", "Asia/Kolkata", "2026-12-31T18:30:00.000Z"],
    ["2026-07-01", "America/New_York", "2026-07-02T04:00:00.000Z"],
    // The clocks change on these days, so midnight has a different offset than the day's start.
    ["2026-03-08", "America/New_York", "2026-03-09T04:00:00.000Z"],
    ["2026-11-01", "America/New_York", "2026-11-02T05:00:00.000Z"],
    ["2026-03-29", "Europe/London", "2026-03-29T23:00:00.000Z"],
    ["2028-02-28", "Pacific/Kiritimati", "2028-02-28T10:00:00.000Z"],
  ])("%s in %s ends at %s", (date, timeZone, expected) => {
    const end = endOfDay(date, timeZone);
    expect(end.toISOString()).toBe(expected);
    expect(dateIn(new Date(end.getTime() - 1), timeZone)).toBe(date);
    expect(dateIn(end, timeZone)).not.toBe(date);
  });
});

it("shows a plain date as that same date", () => {
  expect(formatDate("2026-01-05")).toBe("Jan 5, 2026");
});
