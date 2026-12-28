import { Bird, Cat, Dog, Fish, PawPrint, Rabbit, Rat, Turtle, type LucideIcon, type LucideProps } from "lucide-react";
import { createElement } from "react";
import { isSpeciesKey, type SpeciesKey } from "./registry";

/** Kept apart from the registry, which services load outside React. */
const ICONS: Record<SpeciesKey, LucideIcon> = {
  dog: Dog,
  cat: Cat,
  bird: Bird,
  fish: Fish,
  rabbit: Rabbit,
  smallPet: Rat,
  reptile: Turtle,
  other: PawPrint,
};

/** The species' icon; unknown species get a paw print. */
export function SpeciesIcon({ species, ...props }: LucideProps & { species: string }) {
  return createElement(isSpeciesKey(species) ? ICONS[species] : PawPrint, props);
}
