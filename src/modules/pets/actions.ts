"use server";

import { householdAction } from "@/server/action";
import {
  archivePetSchema,
  createGroupSchema,
  createPetSchema,
  groupIdSchema,
  petIdSchema,
  updateGroupSchema,
  updatePetSchema,
} from "./schema";
import * as pets from "./service";

const createLimit = { name: "create-pet", max: 60, windowSeconds: 60 * 60 };

// Pets

export const createPet = householdAction({
  module: "pets",
  schema: createPetSchema,
  permission: "pets.edit",
  limit: createLimit,
  handler: (context, input) => pets.createPet(context, input),
});

export const updatePet = householdAction({
  module: "pets",
  schema: updatePetSchema,
  permission: "pets.edit",
  handler: (context, input) => pets.updatePet(context, input),
});

export const archivePet = householdAction({
  module: "pets",
  schema: archivePetSchema,
  permission: "pets.edit",
  handler: (context, { petId, reason }) => pets.archivePet(context, petId, reason),
});

export const restorePet = householdAction({
  module: "pets",
  schema: petIdSchema,
  permission: "pets.edit",
  handler: (context, { petId }) => pets.restorePet(context, petId),
});

export const deletePet = householdAction({
  module: "pets",
  schema: petIdSchema,
  permission: "pets.delete",
  handler: (context, { petId }) => pets.deletePet(context, petId),
});

// Groups

export const createGroup = householdAction({
  module: "groups",
  schema: createGroupSchema,
  permission: "pets.edit",
  limit: createLimit,
  handler: (context, input) => pets.createGroup(context, input),
});

export const updateGroup = householdAction({
  module: "groups",
  schema: updateGroupSchema,
  permission: "pets.edit",
  handler: (context, input) => pets.updateGroup(context, input),
});

export const archiveGroup = householdAction({
  module: "groups",
  schema: groupIdSchema,
  permission: "pets.edit",
  handler: (context, { groupId }) => pets.archiveGroup(context, groupId),
});

export const restoreGroup = householdAction({
  module: "groups",
  schema: groupIdSchema,
  permission: "pets.edit",
  handler: (context, { groupId }) => pets.restoreGroup(context, groupId),
});

export const deleteGroup = householdAction({
  module: "groups",
  schema: groupIdSchema,
  permission: "pets.delete",
  handler: (context, { groupId }) => pets.deleteGroup(context, groupId),
});
