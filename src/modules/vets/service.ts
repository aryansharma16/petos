import "server-only";
import type { ClientSession } from "mongoose";
import type { HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { VetModel, type Vet } from "./models";
import type { SaveVetInput } from "./schema";

const GONE = "This vet was deleted.";

export type VetItem = Omit<Vet, "_id" | "householdId" | "createdBy" | "createdAt" | "updatedAt"> & { id: string };

/** Emergency clinics first, then by name. */
export async function listVets(context: HouseholdContext): Promise<VetItem[]> {
  const vets = await VetModel.find({ householdId: context.household.id }).sort({ emergency: -1, name: 1 }).lean<Vet[]>();
  return vets.map(({ _id, name, clinic, phone, emergencyPhone, email, address, website, hours, emergency, notes }) => ({
    id: String(_id), name, clinic, phone, emergencyPhone, email, address, website, hours, emergency, notes,
  }));
}

export async function saveVet(context: HouseholdContext, { id, ...fields }: SaveVetInput) {
  const { user, household } = context;
  return inTransaction(async (session) => {
    if (id) {
      const { matchedCount } = await VetModel.updateOne({ householdId: household.id, _id: id }, { $set: fields }, { session });
      if (!matchedCount) throw new ActionError(GONE);
      await audit("vet.updated", user.id, id, { householdId: household.id, session });
      return { id };
    }
    const [vet] = await VetModel.create([{ ...fields, householdId: household.id, createdBy: user.id }], { session });
    await audit("vet.created", user.id, vet._id, { householdId: household.id, session });
    return { id: String(vet._id) };
  });
}

export async function deleteVet(context: HouseholdContext, id: string) {
  const { user, household } = context;
  await inTransaction(async (session) => {
    const { deletedCount } = await VetModel.deleteOne({ householdId: household.id, _id: id }, { session });
    if (!deletedCount) throw new ActionError(GONE);
    await audit("vet.deleted", user.id, id, { householdId: household.id, session });
  });
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await VetModel.deleteMany({ householdId }, { session });
}
