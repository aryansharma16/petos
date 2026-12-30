import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { AMOUNT_PATTERN } from "@/lib/money";

export const RECORD_TYPES = {
  ALLERGY: "Allergy",
  CONDITION: "Ongoing condition",
  DIAGNOSIS: "Diagnosis",
  SURGERY: "Surgery or procedure",
  NOTE: "Note",
} as const;
export type RecordType = keyof typeof RECORD_TYPES;

export const FREQUENCIES = {
  ONCE_DAILY: "Once a day",
  TWICE_DAILY: "Twice a day",
  THREE_TIMES_DAILY: "Three times a day",
  WEEKLY: "Once a week",
  MONTHLY: "Once a month",
  AS_NEEDED: "When needed",
} as const;
export type Frequency = keyof typeof FREQUENCIES;

export const WEIGHT_UNITS = { kg: "kg", g: "g" } as const;
export type WeightUnit = keyof typeof WEIGHT_UNITS;

export const HEALTH_KINDS = {
  vaccination: "Vaccination",
  visit: "Vet visit",
  medication: "Medication",
  record: "Health note",
  weight: "Weight",
} as const;
export type HealthKind = keyof typeof HEALTH_KINDS;

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];
const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);
const required = (max: number, message: string) => text(max).min(1, message);
const date = z.iso.date("Enter a full date");
const optionalDate = date.or(z.literal(""));
const petId = objectIdSchema.or(z.literal("")).refine(Boolean, "Choose a pet");
/** Typed amounts such as "1,200.50"; the server turns them into minor units for the household's currency. */
export const amountText = z.string().trim().regex(AMOUNT_PATTERN, "Enter an amount like 1200 or 1200.50").or(z.literal(""));

type Check<T> = (value: T, context: z.RefinementCtx) => void;
const issue = (context: z.RefinementCtx, path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

const vaccinationFields = z.object({
  petId,
  vaccine: required(80, "Enter the vaccine"),
  givenOn: date,
  nextDueOn: optionalDate,
  clinic: text(80),
  vet: text(60),
  notes: text(500),
});
const checkVaccination: Check<z.output<typeof vaccinationFields>> = (value, context) => {
  if (value.nextDueOn && value.nextDueOn <= value.givenOn) issue(context, "nextDueOn", "The next dose must be after this one");
};

const visitFields = z.object({
  petId,
  date,
  reason: required(120, "Enter the reason for the visit"),
  clinic: text(80),
  vet: text(60),
  outcome: text(1000),
  cost: amountText,
});

const medicationFields = z.object({
  petId,
  name: required(80, "Enter the medication"),
  dose: text(60),
  frequency: z.enum(keys(FREQUENCIES)),
  instructions: text(200),
  startOn: date,
  endOn: optionalDate,
});
const checkMedication: Check<z.output<typeof medicationFields>> = (value, context) => {
  if (value.endOn && value.endOn < value.startOn) issue(context, "endOn", "The last day can't be before the first");
};

const recordFields = z.object({
  petId,
  type: z.enum(keys(RECORD_TYPES)),
  date,
  title: required(120, "Enter a title"),
  details: text(2000),
});

const weightFields = z.object({
  petId,
  measuredOn: date,
  weight: z.string().trim().regex(/^\d{1,5}(\.\d{1,3})?$/, "Enter a weight like 12.5"),
  unit: z.enum(keys(WEIGHT_UNITS)),
});
const checkWeight: Check<z.output<typeof weightFields>> = (value, context) => {
  if (toGrams(value.weight, value.unit) <= 0) issue(context, "weight", "Enter a weight above zero");
};

/** One form schema per kind, for the browser. */
export const vaccinationSchema = vaccinationFields.superRefine(checkVaccination);
export const visitSchema = visitFields;
export const medicationSchema = medicationFields.superRefine(checkMedication);
export const recordSchema = recordFields;
export const weightSchema = weightFields.superRefine(checkWeight);

/** What the server receives: the kind, and an id when changing an existing entry. */
const extra = <K extends HealthKind>(kind: K) => ({ kind: z.literal(kind), id: objectIdSchema.optional() });

export const saveHealthSchema = z.discriminatedUnion("kind", [
  vaccinationFields.extend(extra("vaccination")).superRefine(checkVaccination),
  visitFields.extend(extra("visit")),
  medicationFields.extend(extra("medication")).superRefine(checkMedication),
  recordFields.extend(extra("record")),
  weightFields.extend(extra("weight")).superRefine(checkWeight),
]);
export type SaveHealthInput = z.output<typeof saveHealthSchema>;

export const healthItemSchema = z.object({ kind: z.enum(keys(HEALTH_KINDS)), id: objectIdSchema });
export const medicationIdSchema = z.object({ medicationId: objectIdSchema });

/** Weights are stored as whole grams. */
export function toGrams(weight: string, unit: WeightUnit) {
  return Math.round(Number(weight) * (unit === "kg" ? 1000 : 1));
}

/** "12.4 kg", or "85 g" under a kilogram. */
export function formatWeight(grams: number) {
  if (grams < 1000) return `${grams} g`;
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(grams / 1000)} kg`;
}
