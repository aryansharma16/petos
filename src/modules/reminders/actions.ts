"use server";

import { householdAction } from "@/server/action";
import { completeReminderSchema, reminderIdSchema, saveReminderSchema } from "./schema";
import * as reminders from "./service";

export const saveReminder = householdAction({
  module: "reminders",
  schema: saveReminderSchema,
  permission: "reminders.edit",
  limit: { name: "save-reminder", max: 200, windowSeconds: 60 * 60 },
  handler: (context, input) => reminders.saveReminder(context, input),
});

export const completeReminder = householdAction({
  module: "reminders",
  schema: completeReminderSchema,
  permission: "care.log",
  handler: (context, { id, dueOn }) => reminders.completeReminder(context, id, dueOn),
});

export const deleteReminder = householdAction({
  module: "reminders",
  schema: reminderIdSchema,
  permission: "reminders.edit",
  handler: (context, { id }) => reminders.deleteReminder(context, id),
});
