import type { Species } from "./define";

export const bird = {
  key: "bird",
  label: "Bird",
  plural: "Birds",
  breedLabel: "Species or variety",
  breedPlaceholder: "e.g. Green-cheeked conure",
  fields: [
    { key: "plumage", label: "Plumage", type: "text", placeholder: "e.g. Green with red tail" },
    { key: "ring", label: "Leg ring number", type: "text", max: 40 },
    {
      key: "wings",
      label: "Wings",
      type: "choice",
      options: { FULL: "Fully flighted", CLIPPED: "Clipped" },
    },
  ],
} as const satisfies Species;
