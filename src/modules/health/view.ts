import "server-only";
import { hasPermission, type HouseholdContext } from "@/server/access/household";
import type { HealthView } from "./components/health-sections";
import type { HealthData } from "./service";

/** What the health sections need, from the loaded data and the person's permissions. */
export function healthView(context: HouseholdContext, health: HealthData, petId?: string): HealthView {
  return {
    householdId: context.household.id,
    pets: health.pets.map((pet) => ({ id: pet.id, name: pet.status === "ARCHIVED" ? `${pet.name} (archived)` : pet.name })),
    petNames: Object.fromEntries(health.pets.map((pet) => [pet.id, pet.name])),
    currency: context.household.currency,
    showCosts: health.showCosts,
    canEdit: hasPermission(context, "health.edit"),
    canLog: hasPermission(context, "care.log"),
    today: health.today,
    petId,
  };
}

/** The `?pet=` choice, when it names a pet this person sees. */
export function chosenPet(health: Pick<HealthData, "pets">, value: string | string[] | undefined) {
  return typeof value === "string" && health.pets.some((pet) => pet.id === value) ? value : undefined;
}
