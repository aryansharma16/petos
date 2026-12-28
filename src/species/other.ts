import type { Species } from "./define";

/** For any animal without its own entry. Its kind goes in the breed field. */
export const other = {
  key: "other",
  label: "Other",
  plural: "Other animals",
  breedLabel: "What kind of animal",
  breedPlaceholder: "e.g. Hen, Tortoise, Horse",
  fields: [{ key: "colour", label: "Colour or markings", type: "text" }],
} as const satisfies Species;
