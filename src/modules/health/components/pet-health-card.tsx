import type { Route } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/stat-card";
import { formatDate, relativeDay } from "@/lib/dates";
import { formatWeight } from "../schema";
import type { PetHealthSummary } from "../service";
import { VaccineBadge } from "./health-sections";
import { WeightChart } from "./weight-chart";

/** A short health summary on a pet's profile, with a link to the full record. */
export function PetHealthCard({ summary, href, today }: { summary: PetHealthSummary; href: Route; today: string }) {
  const { nextVaccination, activeMedications, weights, allergies } = summary;
  const latest = weights.at(-1);
  const facts = [
    {
      label: "Next vaccination",
      value: nextVaccination ? (
        <span className="flex flex-wrap items-center gap-2">
          {nextVaccination.vaccine}, {formatDate(nextVaccination.nextDueOn!)} ({relativeDay(nextVaccination.nextDueOn!, today).toLowerCase()})
          <VaccineBadge status={nextVaccination.status} />
        </span>
      ) : "None due",
    },
    { label: "Medications", value: activeMedications.map((medication) => medication.name).join(", ") || "None" },
    { label: "Allergies", value: allergies.map((allergy) => allergy.title).join(", ") || "None recorded" },
    { label: "Weight", value: latest ? `${formatWeight(latest.grams)} on ${formatDate(latest.measuredOn)}` : "Not recorded" },
  ];
  return (
    <SectionCard
      title="Health"
      action={
        <Button asChild variant="outline">
          <Link href={href}>Full health record</Link>
        </Button>
      }
    >
      <dl className="grid gap-4 sm:grid-cols-2">
        {facts.map((fact) => (
          <div key={fact.label} className="min-w-0">
            <dt className="text-label-md text-muted-foreground">{fact.label}</dt>
            <dd className="text-title-md break-words">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <WeightChart points={weights} />
    </SectionCard>
  );
}
