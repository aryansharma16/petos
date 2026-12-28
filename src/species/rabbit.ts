import type { Species } from "./define";

export const rabbit = {
  key: "rabbit",
  label: "Rabbit",
  plural: "Rabbits",
  breedLabel: "Breed",
  breedPlaceholder: "e.g. Holland Lop",
  fields: [
    { key: "coat", label: "Coat and colour", type: "text", placeholder: "e.g. White with brown ears" },
    {
      key: "lifestyle",
      label: "Lives",
      type: "choice",
      options: { INDOOR: "Indoors", OUTDOOR: "Outdoors", BOTH: "Indoors and outdoors" },
    },
  ],
} as const satisfies Species;
