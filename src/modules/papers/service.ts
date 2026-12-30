import "server-only";
import type { ClientSession } from "mongoose";
import { dateIn } from "@/lib/dates";
import { toMinor } from "@/lib/money";
import { listPets, requirePet } from "@/modules/pets/service";
import { hasPermission, type HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { paperStatus, type PaperKind, type PaperStatus, type PremiumEvery, type TravelType } from "./logic";
import { PaperModel, type Paper } from "./models";
import type { SavePaperInput } from "./schema";

const GONE = "This paper was deleted, or you can no longer see it.";

export type PaperItem = {
  id: string; petId: string; petName: string; kind: PaperKind; status: PaperStatus;
  provider: string; plan: string; phone: string; travelType: TravelType | null; issuer: string;
  reference: string; startsOn: string | null; endsOn: string | null; notes: string;
  /** Null when not recorded, or when this person can't see money. */
  premiumMinor: number | null; currency: string; premiumEvery: PremiumEvery | null;
};

const order: Record<PaperStatus, number> = { EXPIRED: 0, EXPIRING: 1, VALID: 2, NO_END: 3 };

/** Insurance and travel papers for the pets this person sees; expired and expiring ones first. */
export async function loadPapers(context: HouseholdContext) {
  const today = dateIn(new Date(), context.household.timezone);
  const pets = await listPets(context);
  const names = new Map(pets.map((pet) => [pet.id, pet.name]));
  const papers = await PaperModel.find({ householdId: context.household.id, petId: { $in: [...names.keys()] } }).lean<Paper[]>();
  const showMoney = hasPermission(context, "expenses.manage");
  const items: PaperItem[] = papers
    .map((paper) => ({
      id: String(paper._id), petId: String(paper.petId), petName: names.get(String(paper.petId)) ?? "", kind: paper.kind,
      status: paperStatus(paper.endsOn, today), provider: paper.provider, plan: paper.plan, phone: paper.phone,
      travelType: paper.travelType, issuer: paper.issuer, reference: paper.reference, startsOn: paper.startsOn,
      endsOn: paper.endsOn, notes: paper.notes, premiumMinor: showMoney ? paper.premiumMinor : null,
      currency: paper.currency, premiumEvery: paper.premiumEvery,
    }))
    .sort((a, b) => order[a.status] - order[b.status] || (a.endsOn ?? "9").localeCompare(b.endsOn ?? "9") || a.petName.localeCompare(b.petName));
  return {
    today,
    showMoney,
    papers: items,
    pets: pets.filter((pet) => pet.status === "ACTIVE").map((pet) => ({ value: pet.id, label: pet.name })),
  };
}

export type PaperData = Awaited<ReturnType<typeof loadPapers>>;

export async function savePaper(context: HouseholdContext, input: SavePaperInput) {
  const { user, household } = context;
  const { petId, startsOn, endsOn, reference, notes } = input.paper;
  await requirePet(context, petId);
  const common = { petId, kind: input.kind, reference, notes, startsOn: startsOn || null, endsOn: endsOn || null };
  let fields: Record<string, unknown>;
  if (input.kind === "INSURANCE") {
    const { provider, plan, phone, premium, premiumEvery } = input.paper;
    const premiumMinor = premium ? toMinor(premium, household.currency) : null;
    if (premium && premiumMinor === null) throw new ActionError(`Enter the premium in ${household.currency}, like 1200 or 1200.50.`);
    fields = { ...common, provider, plan, phone, premiumMinor, currency: household.currency, premiumEvery: premiumMinor === null ? null : premiumEvery, travelType: null, issuer: "" };
    // Someone who can't see money keeps the premium already recorded.
    if (!hasPermission(context, "expenses.manage")) {
      delete fields.premiumMinor;
      delete fields.premiumEvery;
      delete fields.currency;
    }
  } else {
    const { travelType, issuer } = input.paper;
    fields = { ...common, travelType, issuer, provider: "", plan: "", phone: "", premiumMinor: null, premiumEvery: null };
  }

  return inTransaction(async (session) => {
    if (input.id) {
      // Only papers of pets this person sees can change, and a paper keeps its kind.
      const pets = (await listPets(context)).map((pet) => pet.id);
      const { matchedCount } = await PaperModel.updateOne(
        { householdId: household.id, _id: input.id, kind: input.kind, petId: { $in: pets } },
        { $set: fields },
        { session },
      );
      if (!matchedCount) throw new ActionError(GONE);
      await audit("paper.updated", user.id, input.id, { householdId: household.id, session });
      return { id: input.id };
    }
    const [paper] = await PaperModel.create([{ currency: household.currency, ...fields, householdId: household.id, createdBy: user.id }], { session });
    await audit("paper.created", user.id, paper._id, { householdId: household.id, session });
    return { id: String(paper._id) };
  });
}

export async function deletePaper(context: HouseholdContext, id: string) {
  const { user, household } = context;
  const pets = (await listPets(context)).map((pet) => pet.id);
  await inTransaction(async (session) => {
    const { deletedCount } = await PaperModel.deleteOne({ householdId: household.id, _id: id, petId: { $in: pets } }, { session });
    if (!deletedCount) throw new ActionError(GONE);
    await audit("paper.deleted", user.id, id, { householdId: household.id, session });
  });
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await PaperModel.deleteMany({ householdId }, { session });
}
