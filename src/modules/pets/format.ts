/** Wording shared by pages and components; safe for both server and browser. */
import { speciesOf } from "@/species/registry";
import { ARCHIVE_REASONS, type ArchiveReason, type Neutered, type Sex } from "./schema";

/** "Male (neutered)", "Female (spayed)", or null when not known. */
export function sexLabel(sex: Sex, neutered: Neutered) {
  if (sex === "UNKNOWN") return null;
  const label = sex === "MALE" ? "Male" : "Female";
  if (neutered === "YES") return `${label} (${sex === "MALE" ? "neutered" : "spayed"})`;
  if (neutered === "NO") return `${label} (not ${sex === "MALE" ? "neutered" : "spayed"})`;
  return label;
}

/** "Dog • Golden Retriever". */
export function speciesLine(species: string, breed: string) {
  return [speciesOf(species).label, breed].filter(Boolean).join(" • ");
}

export function archivedLabel(reason: ArchiveReason | null) {
  return reason && reason !== "OTHER" ? ARCHIVE_REASONS[reason] : "Archived";
}

const counter = new Intl.NumberFormat("en");

/** The same on the server and in every browser, so pages don't change after loading. */
export const formatCount = (count: number) => counter.format(count);
