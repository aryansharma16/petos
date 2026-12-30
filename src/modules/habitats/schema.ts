import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";

export const HABITAT_TYPES = {
  AQUARIUM: "Aquarium",
  POND: "Pond",
  TERRARIUM: "Terrarium or vivarium",
  CAGE: "Cage or aviary",
  HUTCH: "Hutch or run",
  ENCLOSURE: "Enclosure",
  OTHER: "Other",
} as const;
export type HabitatType = keyof typeof HABITAT_TYPES;

export const TASKS = {
  WATER_CHANGE: "Water change",
  FILTER: "Filter cleaned",
  SUBSTRATE: "Substrate or bedding changed",
  CLEANING: "Cleaned",
  EQUIPMENT: "Lighting or heating checked",
  OTHER: "Other",
} as const;
export type Task = keyof typeof TASKS;

/** Readings and their units. Which ones a habitat's form shows depends on its type. */
export const READINGS = {
  temperature: { label: "Temperature", unit: "°C", max: 60 },
  humidity: { label: "Humidity", unit: "%", max: 100 },
  ph: { label: "pH", unit: "", max: 14 },
  ammonia: { label: "Ammonia", unit: "ppm", max: 100 },
  nitrite: { label: "Nitrite", unit: "ppm", max: 100 },
  nitrate: { label: "Nitrate", unit: "ppm", max: 500 },
} as const;
export type ReadingKey = keyof typeof READINGS;

const WATER: ReadingKey[] = ["temperature", "ph", "ammonia", "nitrite", "nitrate"];
export function readingsFor(type: HabitatType): ReadingKey[] {
  if (type === "AQUARIUM" || type === "POND") return WATER;
  return ["temperature", "humidity"];
}

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];
const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);
/** A checkbox list sends one value as text and none as false; always make it a list. */
const list = z.preprocess((value) => (Array.isArray(value) ? value : typeof value === "string" ? [value] : []), z.array(z.string().regex(/^(pet|group):[0-9a-f]{24}$/)).max(200));

export const habitatSchema = z.object({
  name: text(60).min(1, "Enter a name"),
  type: z.enum(keys(HABITAT_TYPES)),
  size: text(40),
  residents: list,
  notes: text(500),
});
export const saveHabitatSchema = habitatSchema.extend({ id: objectIdSchema.optional() });
export type SaveHabitatInput = z.output<typeof saveHabitatSchema>;

const reading = z.string().trim().regex(/^(\d{1,3}(\.\d{1,2})?)?$/, "Enter a number like 7.2");

export const readingSchema = z
  .object({
    date: z.iso.date("Enter a full date"),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 09:00").or(z.literal("")),
    temperature: reading.default(""),
    humidity: reading.default(""),
    ph: reading.default(""),
    ammonia: reading.default(""),
    nitrite: reading.default(""),
    nitrate: reading.default(""),
    notes: text(300),
  })
  .superRefine((value, context) => {
    const filled = (Object.keys(READINGS) as ReadingKey[]).filter((key) => value[key]);
    if (filled.length === 0) context.addIssue({ code: "custom", path: ["notes"], message: "Enter at least one reading" });
    for (const key of filled) {
      if (Number(value[key]) > READINGS[key].max) context.addIssue({ code: "custom", path: [key], message: `Enter ${READINGS[key].max} or less` });
    }
  });

export const maintenanceSchema = z.object({
  date: z.iso.date("Enter a full date"),
  task: z.enum(keys(TASKS)),
  notes: text(300),
});

export const saveLogSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("READING"), habitatId: objectIdSchema, reading: readingSchema }),
  z.object({ kind: z.literal("MAINTENANCE"), habitatId: objectIdSchema, maintenance: maintenanceSchema }),
]);
export const idSchema = z.object({ id: objectIdSchema });
