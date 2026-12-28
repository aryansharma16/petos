import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { SPECIES_KEYS, speciesAttributesSchema, type SpeciesKey } from "@/species/registry";

export const SEXES = { MALE: "Male", FEMALE: "Female", UNKNOWN: "Not known" } as const;
export const NEUTERED = { YES: "Yes", NO: "No", UNKNOWN: "Not known" } as const;
export const ARCHIVE_REASONS = { PASSED_AWAY: "Passed away", REHOMED: "Rehomed", OTHER: "Another reason" } as const;
export const PET_STATUSES = ["ACTIVE", "ARCHIVED"] as const;

export type Sex = keyof typeof SEXES;
export type Neutered = keyof typeof NEUTERED;
export type ArchiveReason = keyof typeof ARCHIVE_REASONS;
export type PetStatus = (typeof PET_STATUSES)[number];

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);
const name = text(40).min(1, "Enter a name");
/** Plain dates; empty means not known. Whether they are in the future is checked on the server, in the household's timezone. */
const optionalDate = z.iso.date("Enter a full date").or(z.literal(""));
const species = z.enum(SPECIES_KEYS, "Choose a species");
/** Checked against the chosen species by `withAttributes`, and cleaned on the server. */
const attributes = z.record(z.string().max(40), z.string().max(200)).default({});
const notes = text(1000);

/** Validates the species' own details, so their errors appear next to their fields. */
function withAttributes<T extends z.ZodType<{ species: SpeciesKey; attributes: Record<string, string> }>>(schema: T) {
  return schema.superRefine((value, context) => {
    const result = speciesAttributesSchema(value.species).safeParse(value.attributes);
    for (const issue of result.error?.issues ?? []) {
      context.addIssue({ code: "custom", message: issue.message, path: ["attributes", ...issue.path] });
    }
  });
}

const petFields = {
  name,
  species,
  breed: text(60),
  sex: z.enum(keys(SEXES)),
  neutered: z.enum(keys(NEUTERED)),
  birthDate: optionalDate,
  birthDateApproximate: z.boolean().default(false),
  microchip: text(40),
  acquiredOn: optionalDate,
  acquiredFrom: text(80),
  notes,
  attributes,
};

export const petSchema = withAttributes(z.object(petFields));
export const createPetSchema = withAttributes(z.object({ ...petFields, requestId: z.uuid() }));
export const updatePetSchema = withAttributes(z.object({ ...petFields, petId: objectIdSchema }));
export const petIdSchema = z.object({ petId: objectIdSchema });
export const archivePetSchema = z.object({ petId: objectIdSchema, reason: z.enum(keys(ARCHIVE_REASONS)) });

const groupFields = {
  name,
  species,
  variety: text(60),
  count: z.number("Enter how many there are").int("Enter a whole number").min(1, "Enter at least 1").max(100_000, "Enter 100,000 or fewer"),
  notes,
  attributes,
};

export const groupSchema = withAttributes(z.object(groupFields));
export const createGroupSchema = withAttributes(z.object({ ...groupFields, requestId: z.uuid() }));
export const updateGroupSchema = withAttributes(z.object({ ...groupFields, groupId: objectIdSchema }));
export const groupIdSchema = z.object({ groupId: objectIdSchema });

export type PetInput = z.input<typeof petSchema>;
export type GroupInput = z.input<typeof groupSchema>;
