"use server";

import { householdAction, requireModule } from "@/server/action";
import { healthItemSchema, medicationIdSchema, saveHealthSchema, type HealthKind } from "./schema";
import * as health from "./service";

/** Vaccinations have their own module, which can be switched off separately. */
const moduleOf = (kind: HealthKind) => (kind === "vaccination" ? "vaccinations" : "health");

export const saveHealthItem = householdAction({
  module: "health",
  schema: saveHealthSchema,
  permission: "health.edit",
  limit: { name: "save-health", max: 300, windowSeconds: 60 * 60 },
  handler: (context, input) => {
    requireModule(context, moduleOf(input.kind));
    return health.saveHealthItem(context, input);
  },
});

export const deleteHealthItem = householdAction({
  module: "health",
  schema: healthItemSchema,
  permission: "health.edit",
  handler: (context, { kind, id }) => {
    requireModule(context, moduleOf(kind));
    return health.deleteHealthItem(context, kind, id);
  },
});

export const giveMedication = householdAction({
  module: "health",
  schema: medicationIdSchema,
  permission: "care.log",
  handler: (context, { medicationId }) => health.giveMedication(context, medicationId),
});
