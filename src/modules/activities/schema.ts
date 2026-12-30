import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { subjectSchema } from "@/modules/reminders/schema";

export const ACTIVITY_TYPES = {
  WALK: "Walk",
  PLAY: "Play",
  TRAINING: "Training",
  GROOMING: "Grooming",
  BATH: "Bath",
  NAILS: "Nail trim",
  CLEANING: "Cleaning (litter, cage)",
  OUT_OF_CAGE: "Time out of the cage",
  OTHER: "Other",
} as const;
export type ActivityType = keyof typeof ACTIVITY_TYPES;

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

export const activitySchema = z.object({
  subject: subjectSchema.refine(Boolean, "Choose a pet or group"),
  type: z.enum(keys(ACTIVITY_TYPES)),
  date: z.iso.date("Enter a full date"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 17:30").or(z.literal("")),
  minutes: z.string().trim().regex(/^\d{0,4}$/, "Enter whole minutes, like 45").refine((value) => Number(value) <= 1440, "Enter at most 1440 minutes"),
  distance: z.string().trim().regex(/^(\d{1,3}(\.\d{1,2})?)?$/, "Enter kilometres, like 2.5"),
  notes: z.string().trim().max(300, "Use 300 characters or fewer"),
});
export const saveActivitySchema = activitySchema.extend({ id: objectIdSchema.optional() });
export type SaveActivityInput = z.output<typeof saveActivitySchema>;
export const activityIdSchema = z.object({ id: objectIdSchema });

/** "45 min", "1 h 30 min". */
export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${minutes / 60} h`;
}

/** "2.5 km" from metres. */
export const formatDistance = (metres: number) => `${new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(metres / 1000)} km`;
