import "server-only";
import { randomBytes } from "node:crypto";
import type { ClientSession } from "mongoose";
import type { z } from "zod";
import { HouseholdModel } from "@/modules/households/models";
import { PetModel } from "@/modules/pets/models";
import { requirePet } from "@/modules/pets/service";
import { speciesOf } from "@/species/registry";
import type { HouseholdContext } from "@/server/access/household";
import { audit } from "@/server/audit";
import { FoundPageModel, type FoundPage } from "./models";
import { TOKEN_PATTERN, type foundPageSchema } from "./schema";

const newToken = () => randomBytes(16).toString("base64url");

export type FoundSettings = Pick<FoundPage, "token" | "enabled" | "contactName" | "contactPhone" | "message" | "medicalNote" | "showBreed" | "showMicrochip">;

/** The pet's found page settings, or null when none were saved yet. */
export async function getFoundPage(context: HouseholdContext, petId: string): Promise<FoundSettings | null> {
  await requirePet(context, petId);
  const page = await FoundPageModel.findOne({ householdId: context.household.id, petId }).lean<FoundPage>();
  if (!page) return null;
  const { token, enabled, contactName, contactPhone, message, medicalNote, showBreed, showMicrochip } = page;
  return { token, enabled, contactName, contactPhone, message, medicalNote, showBreed, showMicrochip };
}

export async function saveFoundPage(context: HouseholdContext, petId: string, input: z.output<typeof foundPageSchema>) {
  await requirePet(context, petId);
  const { user, household } = context;
  await FoundPageModel.updateOne(
    { householdId: household.id, petId },
    { $set: input, $setOnInsert: { token: newToken(), createdBy: user.id } },
    { upsert: true },
  );
  await audit("foundPage.updated", user.id, petId, { householdId: household.id, details: { enabled: input.enabled ? "on" : "off" } });
}

/** A new link; QR codes already printed stop working. */
export async function newFoundLink(context: HouseholdContext, petId: string) {
  await requirePet(context, petId);
  const { user, household } = context;
  const { matchedCount } = await FoundPageModel.updateOne({ householdId: household.id, petId }, { $set: { token: newToken() } });
  if (matchedCount) await audit("foundPage.newLink", user.id, petId, { householdId: household.id });
}

export type PublicFoundPage = {
  name: string; species: string; breed: string | null; microchip: string | null;
  message: string; medicalNote: string; contactName: string; contactPhone: string;
};

/**
 * What a finder sees, for anyone holding the link. Only what the owner wrote or ticked; nothing
 * when the page is off, the pet is archived or deleted, or the household is suspended.
 */
export async function publicFoundPage(token: string): Promise<PublicFoundPage | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  const page = await FoundPageModel.findOne({ token, enabled: true }).setOptions({ acrossHouseholds: true }).lean<FoundPage>();
  if (!page) return null;
  const [pet, household] = await Promise.all([
    PetModel.findOne({ householdId: page.householdId, _id: page.petId, deletedAt: null, status: "ACTIVE" }).lean<{ name: string; species: string; breed: string; microchip: string }>(),
    HouseholdModel.findOne({ _id: page.householdId, status: "ACTIVE" }).select({ _id: 1 }).lean(),
  ]);
  if (!pet || !household) return null;
  return {
    name: pet.name,
    species: speciesOf(pet.species).label,
    breed: page.showBreed && pet.breed ? pet.breed : null,
    microchip: page.showMicrochip && pet.microchip ? pet.microchip : null,
    message: page.message,
    medicalNote: page.medicalNote,
    contactName: page.contactName,
    contactPhone: page.contactPhone,
  };
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await FoundPageModel.deleteMany({ householdId }, { session });
}
