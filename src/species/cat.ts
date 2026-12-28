import type { Species } from "./define";

export const cat = {
  key: "cat",
  label: "Cat",
  plural: "Cats",
  breedLabel: "Breed",
  breedPlaceholder: "e.g. British Shorthair, Indie",
  fields: [
    { key: "coat", label: "Coat and colour", type: "text", placeholder: "e.g. Grey tabby" },
    {
      key: "lifestyle",
      label: "Lives",
      type: "choice",
      options: { INDOOR: "Indoors", OUTDOOR: "Outdoors", BOTH: "Indoors and outdoors" },
    },
  ],
} as const satisfies Species;
