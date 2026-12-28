import type { Species } from "./define";

export const fish = {
  key: "fish",
  label: "Fish",
  plural: "Fish",
  breedLabel: "Species or variety",
  breedPlaceholder: "e.g. Neon tetra",
  fields: [
    {
      key: "water",
      label: "Water",
      type: "choice",
      options: { FRESH: "Freshwater", SALT: "Saltwater", BRACKISH: "Brackish" },
    },
    { key: "colour", label: "Colour", type: "text", placeholder: "e.g. Blue and red" },
  ],
} as const satisfies Species;
