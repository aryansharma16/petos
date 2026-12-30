import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { amountText } from "@/modules/health/schema";
import { phoneSchema } from "@/modules/vets/schema";
import { PREMIUM_EVERY, TRAVEL_TYPES } from "./logic";

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];
const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);
const date = z.iso.date("Enter a full date").or(z.literal(""));

const endsAfterStart = (value: { startsOn: string; endsOn: string }, context: z.RefinementCtx) => {
  if (value.startsOn && value.endsOn && value.endsOn < value.startsOn) {
    context.addIssue({ code: "custom", path: ["endsOn"], message: "The end can't be before the start" });
  }
};

export const insuranceSchema = z
  .object({
    petId: objectIdSchema,
    provider: text(80).min(1, "Enter the insurer"),
    plan: text(80),
    reference: text(60),
    startsOn: date,
    endsOn: date,
    premium: amountText,
    premiumEvery: z.enum(keys(PREMIUM_EVERY)),
    phone: phoneSchema,
    notes: text(500),
  })
  .superRefine(endsAfterStart);

export const travelSchema = z
  .object({
    petId: objectIdSchema,
    travelType: z.enum(keys(TRAVEL_TYPES)),
    reference: text(60),
    issuer: text(80),
    startsOn: date,
    endsOn: date,
    notes: text(500),
  })
  .superRefine(endsAfterStart);

export const savePaperSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("INSURANCE"), id: objectIdSchema.optional(), paper: insuranceSchema }),
  z.object({ kind: z.literal("TRAVEL"), id: objectIdSchema.optional(), paper: travelSchema }),
]);
export type SavePaperInput = z.output<typeof savePaperSchema>;
export const paperIdSchema = z.object({ id: objectIdSchema });
