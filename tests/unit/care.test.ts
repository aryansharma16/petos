import { describe, expect, it } from "vitest";
import { formatDistance, formatMinutes } from "@/modules/activities/schema";
import { formatMonth, nextMonth, previousMonth } from "@/modules/expenses/schema";
import { habitatSchema, readingSchema, readingsFor } from "@/modules/habitats/schema";

describe("months", () => {
  it("steps across years", () => {
    expect(previousMonth("2027-01")).toBe("2026-12");
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(nextMonth("2026-09")).toBe("2026-10");
    expect(formatMonth("2026-12")).toBe("December 2026");
  });
});

describe("activities", () => {
  it("formats durations and distances", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(90)).toBe("1 h 30 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatDistance(2500)).toBe("2.5 km");
  });
});

describe("habitats", () => {
  it("asks for water readings for tanks and air readings for the rest", () => {
    expect(readingsFor("AQUARIUM")).toContain("ph");
    expect(readingsFor("TERRARIUM")).toEqual(["temperature", "humidity"]);
  });

  it("needs at least one reading, within its range", () => {
    const base = { date: "2026-12-28", time: "", notes: "" };
    expect(readingSchema.safeParse(base).success).toBe(false);
    expect(readingSchema.safeParse({ ...base, ph: "7.2" }).success).toBe(true);
    expect(readingSchema.safeParse({ ...base, ph: "15" }).success).toBe(false);
  });

  it("turns one ticked resident into a list", () => {
    const habitat = { name: "Tank", type: "AQUARIUM", size: "", notes: "" };
    expect(habitatSchema.parse({ ...habitat, residents: "pet:0123456789abcdef01234567" }).residents).toEqual(["pet:0123456789abcdef01234567"]);
    expect(habitatSchema.parse({ ...habitat, residents: false }).residents).toEqual([]);
  });
});

describe("papers", () => {
  it("is expiring within 30 days and expired the day after it ends", async () => {
    const { paperStatus } = await import("@/modules/papers/logic");
    expect(paperStatus(null, "2026-12-28")).toBe("NO_END");
    expect(paperStatus("2026-12-27", "2026-12-28")).toBe("EXPIRED");
    expect(paperStatus("2026-12-28", "2026-12-28")).toBe("EXPIRING");
    expect(paperStatus("2027-01-27", "2026-12-28")).toBe("EXPIRING");
    expect(paperStatus("2027-01-28", "2026-12-28")).toBe("VALID");
  });
});
