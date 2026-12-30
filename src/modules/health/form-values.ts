/** Turns stored health entries into form values and back. Safe for the server and the browser. */
import { minorToInput } from "@/lib/money";
import type { HealthKind } from "./schema";
import type { MedicationItem, RecordItem, VaccinationItem, VisitItem, WeightItem } from "./service";

export type FormValues = Record<string, string>;

export function vaccinationValues(item: VaccinationItem): FormValues {
  const { petId, vaccine, givenOn, clinic, vet, notes } = item;
  return { petId, vaccine, givenOn, nextDueOn: item.nextDueOn ?? "", clinic, vet, notes };
}

export function visitValues(item: VisitItem): FormValues {
  const { petId, date, reason, clinic, vet, outcome } = item;
  return { petId, date, reason, clinic, vet, outcome, cost: item.costMinor === null ? "" : minorToInput(item.costMinor, item.currency) };
}

export function medicationValues(item: MedicationItem): FormValues {
  const { petId, name, dose, frequency, instructions, startOn } = item;
  return { petId, name, dose, frequency, instructions, startOn, endOn: item.endOn ?? "" };
}

export function recordValues(item: RecordItem): FormValues {
  const { petId, type, date, title, details } = item;
  return { petId, type, date, title, details };
}

export function weightValues(item: WeightItem): FormValues {
  const inKg = item.grams >= 1000;
  return { petId: item.petId, measuredOn: item.measuredOn, weight: String(inKg ? item.grams / 1000 : item.grams), unit: inKg ? "kg" : "g" };
}

/** Empty forms. Dates start at today, and the pet at the one being looked at. */
export function blankValues(kind: HealthKind, today: string, petId = ""): FormValues {
  switch (kind) {
    case "vaccination":
      return { petId, vaccine: "", givenOn: today, nextDueOn: "", clinic: "", vet: "", notes: "" };
    case "visit":
      return { petId, date: today, reason: "", clinic: "", vet: "", outcome: "", cost: "" };
    case "medication":
      return { petId, name: "", dose: "", frequency: "ONCE_DAILY", instructions: "", startOn: today, endOn: "" };
    case "record":
      return { petId, type: "ALLERGY", date: today, title: "", details: "" };
    case "weight":
      return { petId, measuredOn: today, weight: "", unit: "kg" };
  }
}
