import { describe, expect, it } from "vitest";
import { addDays, daysBetween, relativeDay } from "@/lib/dates";
import { formatMoney, minorToInput, toMinor } from "@/lib/money";
import { nextOccurrence } from "@/lib/repeat";
import { medicationState, vaccineKey, vaccineStatuses } from "@/modules/health/logic";
import { formatWeight, saveHealthSchema, toGrams } from "@/modules/health/schema";

describe("plain dates", () => {
  it("adds days across months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-28", "2027-01-06")).toBe(9);
    expect(relativeDay("2026-12-29", "2026-12-28")).toBe("Tomorrow");
    expect(relativeDay("2026-12-25", "2026-12-28")).toBe("3 days ago");
  });
});

describe("repeat rules", () => {
  it("moves to the first date after the one given", () => {
    expect(nextOccurrence("2026-12-28", "DAILY", "2026-12-28")).toBe("2026-12-29");
    expect(nextOccurrence("2026-12-28", "WEEKLY", "2026-12-28")).toBe("2027-01-04");
    expect(nextOccurrence("2026-12-28", "YEARLY", "2026-12-28")).toBe("2027-12-28");
    expect(nextOccurrence("2026-12-28", "NONE", "2026-12-28")).toBeNull();
  });

  it("keeps a monthly reminder on its day, even after a short month", () => {
    expect(nextOccurrence("2026-01-31", "MONTHLY", "2026-01-31")).toBe("2026-02-28");
    expect(nextOccurrence("2026-01-31", "MONTHLY", "2026-02-28")).toBe("2026-03-31");
    expect(nextOccurrence("2028-02-29", "YEARLY", "2028-02-29")).toBe("2029-02-28");
    expect(nextOccurrence("2028-02-29", "YEARLY", "2031-06-01")).toBe("2032-02-29");
  });

  it("skips past dates when finished late, and stays quick for old reminders", () => {
    expect(nextOccurrence("2026-12-01", "WEEKLY", "2026-12-28")).toBe("2026-12-29");
    expect(nextOccurrence("2000-01-01", "DAILY", "2026-12-28")).toBe("2026-12-29");
    for (let day = 0; day < 400; day += 13) {
      const after = addDays("2026-01-15", day);
      const next = nextOccurrence("2026-01-15", "MONTHLY", after)!;
      expect(next > after).toBe(true);
      expect(next.endsWith("-15")).toBe(true);
      expect(daysBetween(after, next)).toBeLessThanOrEqual(31);
    }
  });
});

describe("money", () => {
  it("turns typed amounts into minor units and back", () => {
    expect(toMinor("1,200.50", "INR")).toBe(120050);
    expect(toMinor("1200", "INR")).toBe(120000);
    expect(toMinor("0.5", "USD")).toBe(50);
    expect(toMinor("1500", "JPY")).toBe(1500);
    expect(toMinor("1500.5", "JPY")).toBeNull();
    expect(toMinor("12,00", "INR")).toBeNull();
    expect(toMinor("-3", "INR")).toBeNull();
    expect(minorToInput(120050, "INR")).toBe("1200.50");
    expect(minorToInput(1500, "JPY")).toBe("1500");
    expect(formatMoney(120050, "INR")).toBe("₹1,200.50");
  });
});

describe("vaccinations", () => {
  const today = "2026-12-28";
  const dose = (id: string, givenOn: string, nextDueOn: string | null, vaccine = "Rabies", petId = "p1") => ({ id, petId, vaccine, givenOn, nextDueOn });

  it("judges only the latest dose of each vaccine for each pet", () => {
    const statuses = vaccineStatuses(
      [
        dose("a", "2023-01-06", "2024-01-06"),
        dose("b", "2024-01-06", "2027-01-06", "rabies "),
        dose("c", "2026-01-01", "2026-12-01", "FVRCP"),
        dose("d", "2026-06-01", "2027-06-01", "FVRCP", "p2"),
        dose("e", "2026-06-01", null, "Leptospirosis"),
      ],
      today,
    );
    expect(Object.fromEntries(statuses.map((s) => [s.id, s.status]))).toEqual({
      a: "REPLACED", b: "DUE_SOON", c: "OVERDUE", d: "CURRENT", e: "NO_BOOSTER",
    });
    expect(vaccineKey("  Rabies   (3-year) ")).toBe("rabies (3-year)");
  });
});

describe("medications", () => {
  const today = "2026-12-28";
  const med = (frequency: Parameters<typeof medicationState>[0]["frequency"], startOn = "2026-12-01", endOn: string | null = null) => ({ frequency, startOn, endOn });

  it("counts daily doses", () => {
    expect(medicationState(med("TWICE_DAILY"), { lastGivenOn: today, givenToday: 1 }, today)).toMatchObject({ active: true, due: true, perDay: 2 });
    expect(medicationState(med("TWICE_DAILY"), { lastGivenOn: today, givenToday: 2 }, today)).toMatchObject({ due: false });
  });

  it("follows the last dose for weekly and monthly ones", () => {
    expect(medicationState(med("WEEKLY"), { lastGivenOn: "2026-12-21", givenToday: 0 }, today)).toMatchObject({ due: true, nextOn: "2026-12-28" });
    expect(medicationState(med("WEEKLY"), { lastGivenOn: "2026-12-22", givenToday: 0 }, today)).toMatchObject({ due: false, nextOn: "2026-12-29" });
    expect(medicationState(med("MONTHLY"), { lastGivenOn: "2026-12-01", givenToday: 0 }, today)).toMatchObject({ due: false, nextOn: "2027-01-01" });
    expect(medicationState(med("MONTHLY", "2026-12-20"), { lastGivenOn: null, givenToday: 0 }, today)).toMatchObject({ due: true });
    expect(medicationState(med("AS_NEEDED"), { lastGivenOn: null, givenToday: 0 }, today)).toMatchObject({ due: false });
  });

  it("is inactive before the first day and after the last", () => {
    expect(medicationState(med("ONCE_DAILY", "2027-01-01"), { lastGivenOn: null, givenToday: 0 }, today)).toEqual({ active: false, reason: "NOT_STARTED" });
    expect(medicationState(med("ONCE_DAILY", "2026-12-01", "2026-12-27"), { lastGivenOn: null, givenToday: 0 }, today)).toEqual({ active: false, reason: "FINISHED" });
    expect(medicationState(med("ONCE_DAILY", "2026-12-01", today), { lastGivenOn: null, givenToday: 0 }, today)).toMatchObject({ active: true });
  });
});

describe("health forms", () => {
  const petId = "0123456789abcdef01234567";

  it("checks each kind's own rules", () => {
    const vaccination = { kind: "vaccination", petId, vaccine: "Rabies", givenOn: "2026-12-01", nextDueOn: "2026-11-01", clinic: "", vet: "", notes: "" };
    expect(saveHealthSchema.safeParse(vaccination).error?.issues[0]).toMatchObject({ path: ["nextDueOn"] });
    expect(saveHealthSchema.safeParse({ ...vaccination, nextDueOn: "" }).success).toBe(true);
    expect(saveHealthSchema.safeParse({ ...vaccination, petId: "" }).error?.issues[0].message).toBe("Choose a pet");
    const weight = { kind: "weight", petId, measuredOn: "2026-12-01", weight: "0", unit: "kg" };
    expect(saveHealthSchema.safeParse(weight).success).toBe(false);
    expect(saveHealthSchema.safeParse({ ...weight, weight: "12.4" }).success).toBe(true);
    expect(saveHealthSchema.safeParse({ ...weight, kind: "unknown" }).success).toBe(false);
  });

  it("stores weights in grams", () => {
    expect(toGrams("12.4", "kg")).toBe(12400);
    expect(toGrams("85", "g")).toBe(85);
    expect(formatWeight(12400)).toBe("12.4 kg");
    expect(formatWeight(85)).toBe("85 g");
  });
});
