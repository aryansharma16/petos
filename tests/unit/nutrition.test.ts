import { describe, expect, it } from "vitest";
import { FOODS, searchFoods, SOURCES } from "@/modules/knowledge/food-safety";
import { caloriesPerDay, formatAmount, parseTimes, stockOf, toBase, toInput } from "@/modules/nutrition/logic";
import { planSchema } from "@/modules/nutrition/schema";
import { SPECIES_KEYS } from "@/species/registry";

describe("food amounts", () => {
  it("stores weights in grams, volumes in millilitres, and counts pieces", () => {
    expect(toBase("11.4", "kg")).toEqual({ measure: "g", amount: 11400 });
    expect(toBase("0.5", "pieces")).toEqual({ measure: "piece", amount: 0.5 });
    expect(toBase("1.25", "l")).toEqual({ measure: "ml", amount: 1250 });
    expect(formatAmount(6800, "g")).toBe("6.8 kg");
    expect(formatAmount(850, "g")).toBe("850 g");
    expect(formatAmount(1, "piece")).toBe("1 piece");
    expect(toInput(6800, "g")).toEqual({ amount: "6.8", unit: "kg" });
    expect(toInput(3, "piece")).toEqual({ amount: "3", unit: "pieces" });
  });

  it("reads meal times however they are typed", () => {
    expect(parseTimes("18:00, 7:30 7.30")).toEqual(["07:30", "18:00"]);
    expect(parseTimes("7:30pm")).toBeNull();
    expect(parseTimes("24:00")).toBeNull();
    const plan = { subject: "pet:0123456789abcdef01234567", foodId: "0123456789abcdef01234567", portion: "150", portionUnit: "g", portionLabel: "", notes: "", active: true };
    expect(planSchema.safeParse({ ...plan, times: "07:30, 18:00" }).success).toBe(true);
    expect(planSchema.safeParse({ ...plan, times: "breakfast" }).error?.issues[0].message).toBe("Enter times like 07:30, 18:00");
    expect(planSchema.safeParse({ ...plan, times: "07:30", portion: "0" }).success).toBe(false);
  });

  it("warns before food runs out", () => {
    expect(stockOf({ stock: 6800, lowAt: null }, 340)).toEqual({ daysLeft: 20, status: "OK" });
    expect(stockOf({ stock: 2000, lowAt: null }, 340)).toEqual({ daysLeft: 5, status: "LOW" });
    expect(stockOf({ stock: 3, lowAt: 4 }, 0)).toEqual({ daysLeft: null, status: "LOW" });
    expect(stockOf({ stock: -150, lowAt: null }, 300)).toMatchObject({ status: "OUT" });
  });

  it("works out calories per day", () => {
    expect(caloriesPerDay(380, "g", 340)).toBe(1292);
    expect(caloriesPerDay(85, "piece", 2)).toBe(170);
    expect(caloriesPerDay(null, "g", 340)).toBeNull();
  });
});

describe("food safety lookup", () => {
  it("cites a known source and a real species in every entry", () => {
    for (const food of FOODS) {
      expect(food.advice.length, food.name).toBeGreaterThan(0);
      for (const item of food.advice) {
        expect(Object.keys(SOURCES)).toContain(item.source);
        for (const audience of item.for) expect([...SPECIES_KEYS, "all"]).toContain(audience);
      }
    }
    for (const source of Object.values(SOURCES)) expect(source.url).toMatch(/^https:\/\//);
  });

  it("finds foods by other names and keeps only advice for the chosen animal", () => {
    expect(searchFoods("raisin", "").map((food) => food.name)).toEqual(["Grapes and raisins"]);
    const forDogs = searchFoods("raisin", "dog")[0];
    expect(forDogs.advice.map((item) => item.verdict)).toEqual(["AVOID"]);
    const forRabbits = searchFoods("avocado", "rabbit")[0];
    expect(forRabbits.advice[0].verdict).toBe("AVOID");
    // General advice applies to every animal; species-only advice doesn't leak to others.
    expect(searchFoods("chocolate", "fish")[0].advice.every((item) => item.for.includes("all"))).toBe(true);
    expect(searchFoods("timothy", "dog")).toEqual([]);
  });
});
