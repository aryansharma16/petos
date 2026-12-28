/**
 * Every species PetOS knows. Each one lists its own extra details, which are validated by
 * `attributesSchema()` and stored in the flexible `attributes` field. Adding a species is one new
 * file plus a line here, with no database change. Never rename a key: it is stored on pets.
 */
import { bird } from "./bird";
import { cat } from "./cat";
import { attributesSchema, type Species } from "./define";
import { dog } from "./dog";
import { fish } from "./fish";
import { other } from "./other";
import { rabbit } from "./rabbit";
import { reptile } from "./reptile";
import { smallPet } from "./small-pet";

export const SPECIES = { dog, cat, bird, fish, rabbit, smallPet, reptile, other } as const satisfies Record<string, Species>;

export type SpeciesKey = keyof typeof SPECIES;
export const SPECIES_KEYS = Object.keys(SPECIES) as [SpeciesKey, ...SpeciesKey[]];

export const isSpeciesKey = (value: string): value is SpeciesKey => Object.hasOwn(SPECIES, value);

/** Unknown keys, such as a species removed later, fall back to "Other" so old pets still show. */
export function speciesOf(key: string): Species {
  return isSpeciesKey(key) ? SPECIES[key] : SPECIES.other;
}

export function speciesAttributesSchema(key: SpeciesKey) {
  return attributesSchema(SPECIES[key]);
}

export { describeAttributes, type Species, type SpeciesField } from "./define";
