"use server";

import { householdAction } from "@/server/action";
import { saveVetSchema, vetIdSchema } from "./schema";
import * as vets from "./service";

export const saveVet = householdAction({
  module: "vets",
  schema: saveVetSchema,
  permission: "health.edit",
  limit: { name: "save-vet", max: 100, windowSeconds: 60 * 60 },
  handler: (context, input) => vets.saveVet(context, input),
});

export const deleteVet = householdAction({
  module: "vets",
  schema: vetIdSchema,
  permission: "health.edit",
  handler: (context, { id }) => vets.deleteVet(context, id),
});
