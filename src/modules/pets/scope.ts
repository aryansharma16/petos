import "server-only";
import type { HouseholdContext } from "@/server/access/household";

type Extra = Record<string, unknown>;

/**
 * Every query for pets goes through these, so nobody sees a deleted pet, a pet from another
 * household, or a pet outside the ones they were given.
 */
export function petFilter({ household, petScope }: Pick<HouseholdContext, "household" | "petScope">, extra: Extra = {}) {
  const base = { householdId: household.id, deletedAt: null, ...extra };
  return petScope.all ? base : { ...base, $and: [{ _id: { $in: petScope.petIds } }] };
}

export function groupFilter({ household, petScope }: Pick<HouseholdContext, "household" | "petScope">, extra: Extra = {}) {
  const base = { householdId: household.id, deletedAt: null, ...extra };
  return petScope.all ? base : { ...base, $and: [{ _id: { $in: petScope.groupIds } }] };
}
