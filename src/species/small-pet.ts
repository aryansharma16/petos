import type { Species } from "./define";

/** Hamsters, guinea pigs, gerbils, rats, mice, ferrets, chinchillas and the like. */
export const smallPet = {
  key: "smallPet",
  label: "Small pet",
  plural: "Small pets",
  breedLabel: "Kind and breed",
  breedPlaceholder: "e.g. Syrian hamster, Guinea pig",
  fields: [{ key: "coat", label: "Coat and colour", type: "text", placeholder: "e.g. Golden" }],
} as const satisfies Species;
