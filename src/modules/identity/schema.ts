import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { phoneSchema } from "@/modules/vets/schema";

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);

/** What a person who finds the pet sees. Nothing is shown unless the owner writes or ticks it here. */
export const foundPageSchema = z
  .object({
    enabled: z.boolean(),
    contactName: text(60),
    contactPhone: phoneSchema,
    message: text(300),
    medicalNote: text(300),
    showBreed: z.boolean(),
    showMicrochip: z.boolean(),
  })
  .superRefine((value, context) => {
    if (!value.enabled) return;
    if (!value.contactName) context.addIssue({ code: "custom", path: ["contactName"], message: "Enter who the finder should contact" });
    if (!/\d/.test(value.contactPhone)) context.addIssue({ code: "custom", path: ["contactPhone"], message: "Enter a phone number for the finder" });
  });
export const saveFoundPageSchema = z.object({ petId: objectIdSchema, page: foundPageSchema });
export const foundPetSchema = z.object({ petId: objectIdSchema });

/** 22 URL-safe characters: 128 random bits. */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;
