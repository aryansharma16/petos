"use server";

import { householdAction } from "@/server/action";
import { foundPetSchema, saveFoundPageSchema } from "./schema";
import * as identity from "./service";

export const saveFoundPage = householdAction({
  module: "pets",
  schema: saveFoundPageSchema,
  permission: "pets.edit",
  limit: { name: "save-found-page", max: 60, windowSeconds: 60 * 60 },
  handler: (context, { petId, page }) => identity.saveFoundPage(context, petId, page),
});

export const newFoundLink = householdAction({
  module: "pets",
  schema: foundPetSchema,
  permission: "pets.edit",
  limit: { name: "new-found-link", max: 20, windowSeconds: 60 * 60 },
  handler: (context, { petId }) => identity.newFoundLink(context, petId),
});
