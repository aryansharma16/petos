"use server";

import { householdAction } from "@/server/action";
import { activityIdSchema, saveActivitySchema } from "./schema";
import * as activities from "./service";

export const saveActivity = householdAction({
  module: "activities",
  schema: saveActivitySchema,
  permission: "care.log",
  limit: { name: "save-activity", max: 300, windowSeconds: 60 * 60 },
  handler: (context, input) => activities.saveActivity(context, input),
});

export const deleteActivity = householdAction({
  module: "activities",
  schema: activityIdSchema,
  permission: "care.log",
  handler: (context, { id }) => activities.deleteActivity(context, id),
});
