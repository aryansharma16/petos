import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { REPEATS } from "@/lib/repeat";

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];
const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`);

/** "pet:<id>", "group:<id>", or "" for the whole household. One dropdown chooses either. */
export const subjectSchema = z.string().regex(/^((pet|group):[0-9a-f]{24})?$/, "Choose a pet or group from the list");

export const reminderSchema = z.object({
  title: text(100).min(1, "Enter what needs doing"),
  dueOn: z.iso.date("Enter a full date"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time like 08:30").or(z.literal("")),
  repeat: z.enum(keys(REPEATS)),
  subject: subjectSchema,
  assigneeId: objectIdSchema.or(z.literal("")),
  notes: text(500),
});

export const saveReminderSchema = reminderSchema.extend({ id: objectIdSchema.optional() });
export type SaveReminderInput = z.output<typeof saveReminderSchema>;

/** The due date the person saw, so two people finishing the same reminder count once. */
export const completeReminderSchema = z.object({ id: objectIdSchema, dueOn: z.iso.date() });
export const reminderIdSchema = z.object({ id: objectIdSchema });

export function parseSubject(subject: string) {
  const [kind, id] = subject.split(":");
  return { petId: kind === "pet" ? id : null, groupId: kind === "group" ? id : null };
}
