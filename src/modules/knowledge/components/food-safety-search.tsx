"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Field, SelectField } from "@/components/ui/field";
import { SPECIES, SPECIES_KEYS, type SpeciesKey } from "@/species/registry";
import { searchFoods, SOURCES, VERDICTS, type Audience, type Verdict } from "../food-safety";

const TONES: Record<Verdict, "destructive" | "warning" | "success"> = { AVOID: "destructive", LIMIT: "warning", SAFE: "success" };

const audienceLabel = (audience: Audience[]) =>
  audience.includes("all") ? "All pets" : audience.map((key) => SPECIES[key as SpeciesKey].label).join(", ");

/** Searches the food safety list as you type. All the data is in the page, so it works offline too. */
export function FoodSafetySearch({ initialSpecies }: { initialSpecies: SpeciesKey | "" }) {
  const [query, setQuery] = useState("");
  const [species, setSpecies] = useState<SpeciesKey | "">(initialSpecies);
  const results = searchFoods(query, species);

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4 p-4 md:grid-cols-[2fr_1fr] md:p-5">
        <Field
          label="Food"
          type="search"
          placeholder="e.g. grapes, avocado, hay"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
        />
        <SelectField label="Animal" value={species} onChange={(event) => setSpecies(event.target.value as SpeciesKey | "")}>
          <option value="">Any animal</option>
          {SPECIES_KEYS.filter((key) => key !== "other").map((key) => (
            <option key={key} value={key}>{SPECIES[key].label}</option>
          ))}
        </SelectField>
      </Card>

      <p role="status" className="text-body-sm text-muted-foreground">
        {results.length === 0
          ? "No entry for that. It doesn't mean it is safe: ask your vet."
          : `${results.length} ${results.length === 1 ? "entry" : "entries"}`}
      </p>

      <ul aria-label="Foods" className="grid gap-3 md:grid-cols-2">
        {results.map((food) => (
          <li key={food.name}>
            <Card className="grid h-full content-start gap-3 p-4">
              <h2 className="text-title-lg">{food.name}</h2>
              {food.advice.map((item, index) => (
                <div key={index} className="grid gap-1 border-t pt-3 first-of-type:border-t-0 first-of-type:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={TONES[item.verdict]}>{VERDICTS[item.verdict]}</Badge>
                    <span className="text-label-md text-muted-foreground">{audienceLabel(item.for)}</span>
                  </div>
                  <p className="text-body-md">{item.note}</p>
                  <a
                    href={SOURCES[item.source].url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 self-start text-body-sm text-primary hover:underline pointer-coarse:py-2"
                  >
                    {SOURCES[item.source].title}
                    <ExternalLink className="size-3.5" aria-hidden />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </div>
              ))}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
