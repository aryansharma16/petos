import { cn } from "@/lib/cn";
import { SpeciesIcon } from "@/species/icons";
import { speciesOf } from "@/species/registry";

/** The species' icon until photos arrive in milestone 5. */
export function PetAvatar({ species, className }: { species: string; className?: string }) {
  const { label } = speciesOf(species);
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("flex shrink-0 items-center justify-center bg-primary-tint text-primary-tint-foreground", className)}
    >
      <SpeciesIcon species={species} className="size-1/2" aria-hidden />
    </span>
  );
}
