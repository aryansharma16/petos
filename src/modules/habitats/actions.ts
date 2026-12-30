"use server";

import { householdAction } from "@/server/action";
import { idSchema, saveHabitatSchema, saveLogSchema } from "./schema";
import * as habitats from "./service";

const limit = { name: "save-habitat", max: 300, windowSeconds: 60 * 60 };

export const saveHabitat = householdAction({
  module: "habitats",
  schema: saveHabitatSchema,
  permission: "pets.edit",
  limit,
  handler: (context, input) => habitats.saveHabitat(context, input),
});

export const deleteHabitat = householdAction({
  module: "habitats",
  schema: idSchema,
  permission: "pets.edit",
  handler: (context, { id }) => habitats.deleteHabitat(context, id),
});

export const saveHabitatLog = householdAction({
  module: "habitats",
  schema: saveLogSchema,
  permission: "care.log",
  limit,
  handler: (context, input) => habitats.saveLog(context, input),
});

export const deleteHabitatLog = householdAction({
  module: "habitats",
  schema: idSchema,
  permission: "care.log",
  handler: (context, { id }) => habitats.deleteLog(context, id),
});
