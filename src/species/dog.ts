import type { Species } from "./define";

export const dog = {
  key: "dog",
  label: "Dog",
  plural: "Dogs",
  breedLabel: "Breed",
  breedPlaceholder: "e.g. Golden Retriever, Indie",
  fields: [
    { key: "coat", label: "Coat and colour", type: "text", placeholder: "e.g. Light golden" },
    {
      key: "size",
      label: "Size",
      type: "choice",
      options: { TOY: "Toy", SMALL: "Small", MEDIUM: "Medium", LARGE: "Large", GIANT: "Giant" },
    },
  ],
} as const satisfies Species;
