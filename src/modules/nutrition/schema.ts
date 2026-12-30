import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { subjectSchema } from "@/modules/reminders/schema";
import { AMOUNT_UNITS, parseTimes } from "./logic";

export const FOOD_KINDS = {
  DRY: "Dry food",
  WET: "Wet food",
  FRESH: "Fresh or raw",
  HAY: "Hay",
  PELLETS: "Pellets",
  FLAKES: "Flakes or granules",
  LIVE: "Live or frozen",
  TREATS: "Treats",
  SUPPLEMENT: "Supplement",
  OTHER: "Other",
} as const;
export type FoodKind = keyof typeof FOOD_KINDS;

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];
const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);
const decimal = (message: string) => z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, message);
const unit = z.enum(keys(AMOUNT_UNITS));

export const foodSchema = z.object({
  name: text(80).min(1, "Enter the food's name"),
  brand: text(60),
  kind: z.enum(keys(FOOD_KINDS)),
  stock: decimal("Enter how much is left, like 6.8"),
  stockUnit: unit,
  lowAt: decimal("Enter an amount like 2, or leave it empty").or(z.literal("")),
  kcal: decimal("Enter a number like 380, or leave it empty").or(z.literal("")),
  notes: text(300),
});
export const saveFoodSchema = foodSchema.extend({ id: objectIdSchema.optional() });
export type SaveFoodInput = z.output<typeof saveFoodSchema>;

export const restockSchema = z.object({
  amount: decimal("Enter how much you bought, like 11.4").refine((value) => Number(value) > 0, "Enter more than zero"),
  unit,
});
export const restockFoodSchema = restockSchema.extend({ foodId: objectIdSchema });

export const planSchema = z.object({
  subject: subjectSchema.refine(Boolean, "Choose a pet or group"),
  foodId: objectIdSchema.or(z.literal("")).refine(Boolean, "Choose a food, or add it to the inventory first"),
  portion: decimal("Enter the amount for each meal, like 150").refine((value) => Number(value) > 0, "Enter more than zero"),
  portionUnit: unit,
  portionLabel: text(40),
  times: z
    .string()
    .trim()
    .min(1, "Enter at least one time")
    .refine((value) => parseTimes(value) !== null, "Enter times like 07:30, 18:00")
    .refine((value) => (parseTimes(value)?.length ?? 0) <= 8, "Use 8 meal times or fewer"),
  notes: text(200),
  active: z.boolean().default(true),
});
export const savePlanSchema = planSchema.extend({ id: objectIdSchema.optional() });
export type SavePlanInput = z.output<typeof savePlanSchema>;

export const mealSchema = z.object({ planId: objectIdSchema, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) });
export const idSchema = z.object({ id: objectIdSchema });
