import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);
/** Digits, spaces, +, -, ( and ); what people type for phone numbers. */
export const phoneSchema = text(30).regex(/^[+\d\s()-]*$/, "Use digits, spaces, +, - and brackets only");

export const vetSchema = z.object({
  name: text(80).min(1, "Enter the vet's or the clinic's name"),
  clinic: text(80),
  phone: phoneSchema,
  emergencyPhone: phoneSchema,
  email: text(120).pipe(z.union([z.literal(""), z.email("Enter a full email address")])),
  address: text(200),
  website: text(200).pipe(z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Enter a full address starting with https://" })])),
  hours: text(120),
  emergency: z.boolean(),
  notes: text(500),
});
export const saveVetSchema = vetSchema.extend({ id: objectIdSchema.optional() });
export type SaveVetInput = z.output<typeof saveVetSchema>;
export const vetIdSchema = z.object({ id: objectIdSchema });

/** "tel:" links accept only digits and a leading +. */
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
