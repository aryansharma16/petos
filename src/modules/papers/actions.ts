"use server";

import { householdAction } from "@/server/action";
import { paperIdSchema, savePaperSchema } from "./schema";
import * as papers from "./service";

export const savePaper = householdAction({
  module: "papers",
  schema: savePaperSchema,
  permission: "pets.edit",
  limit: { name: "save-paper", max: 100, windowSeconds: 60 * 60 },
  handler: (context, input) => papers.savePaper(context, input),
});

export const deletePaper = householdAction({
  module: "papers",
  schema: paperIdSchema,
  permission: "pets.edit",
  handler: (context, { id }) => papers.deletePaper(context, id),
});
