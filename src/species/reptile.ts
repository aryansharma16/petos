import type { Species } from "./define";

export const reptile = {
  key: "reptile",
  label: "Reptile",
  plural: "Reptiles",
  breedLabel: "Species",
  breedPlaceholder: "e.g. Leopard gecko, Red-eared slider",
  fields: [
    { key: "morph", label: "Morph or colour", type: "text", placeholder: "e.g. Tangerine" },
    {
      key: "diet",
      label: "Diet",
      type: "choice",
      options: { INSECTIVORE: "Insects", HERBIVORE: "Plants", CARNIVORE: "Meat", OMNIVORE: "Mixed" },
    },
  ],
} as const satisfies Species;
