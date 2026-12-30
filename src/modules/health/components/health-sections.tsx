import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { EmptyNote, SectionCard } from "@/components/ui/stat-card";
import { LocalTime } from "@/components/local-time";
import { cn } from "@/lib/cn";
import { formatDate, relativeDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { medicationValues, recordValues, vaccinationValues, visitValues, weightValues } from "../form-values";
import { VACCINE_STATUS_LABELS, type VaccineStatus } from "../logic";
import { FREQUENCIES, formatWeight, RECORD_TYPES } from "../schema";
import type { MedicationItem, RecordItem, VaccinationItem, VisitItem, WeightItem } from "../service";
import { DeleteHealthButton, GiveButton, HealthDialog, type PetOption } from "./health-dialogs";
import { WeightChart } from "./weight-chart";

/** What every section needs to show entries and their buttons. */
export type HealthView = {
  householdId: string;
  /** For the dialogs' pet dropdown. */
  pets: PetOption[];
  petNames: Record<string, string>;
  currency: string;
  showCosts: boolean;
  canEdit: boolean;
  canLog: boolean;
  today: string;
  /** The pet being looked at, if only one. */
  petId?: string;
};

const STATUS_TONES: Record<VaccineStatus, "destructive" | "warning" | "success" | "neutral"> = {
  OVERDUE: "destructive",
  DUE_SOON: "warning",
  CURRENT: "success",
  NO_BOOSTER: "neutral",
  REPLACED: "neutral",
};

export function VaccineBadge({ status }: { status: VaccineStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{VACCINE_STATUS_LABELS[status]}</Badge>;
}

/** Pet name first, unless the page is about one pet already. */
const titled = (view: HealthView, petId: string, text: string) => (view.petId ? text : `${view.petNames[petId] ?? "Pet"} — ${text}`);

function Row({ children, className }: { children: ReactNode; className?: string }) {
  // The text takes the row; on narrow screens the buttons wrap below it instead of squeezing it.
  return (
    <li className={cn("flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0 [&>div:first-child]:min-w-0 [&>div:first-child]:flex-1 [&>div:first-child]:basis-60", className)}>
      {children}
    </li>
  );
}

function Edit({ view, children }: { view: HealthView; children: ReactNode }) {
  return view.canEdit ? <div className="flex shrink-0 items-center">{children}</div> : null;
}

const common = (view: HealthView) => ({
  householdId: view.householdId,
  pets: view.pets,
  currency: view.currency,
  showCosts: view.showCosts,
});

export function VaccinationList({ view, doses, limit }: { view: HealthView; doses: VaccinationItem[]; limit?: number }) {
  const shown = limit ? doses.slice(0, limit) : doses;
  if (shown.length === 0) return <EmptyNote>No vaccinations recorded.</EmptyNote>;
  return (
    <ul aria-label="Vaccinations" className="divide-y">
      {shown.map((dose) => (
        <Row key={dose.id}>
          <div className="min-w-0">
            <p className="text-title-md break-words">{titled(view, dose.petId, dose.vaccine)}</p>
            <p className="text-body-sm text-muted-foreground">
              {[`Given ${formatDate(dose.givenOn)}`, dose.clinic, dose.vet].filter(Boolean).join(" • ")}
            </p>
            {dose.nextDueOn && dose.status !== "REPLACED" && (
              <p className="text-body-sm">
                Next dose {formatDate(dose.nextDueOn)} ({relativeDay(dose.nextDueOn, view.today).toLowerCase()})
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <VaccineBadge status={dose.status} />
            <Edit view={view}>
              <HealthDialog {...common(view)} kind="vaccination" id={dose.id} values={vaccinationValues(dose)} />
              <DeleteHealthButton householdId={view.householdId} kind="vaccination" id={dose.id} what={dose.vaccine} />
            </Edit>
          </div>
        </Row>
      ))}
    </ul>
  );
}

function doseLine(medication: MedicationItem) {
  const { state } = medication;
  if (!state.active) return state.reason === "NOT_STARTED" ? `Starts ${formatDate(medication.startOn)}` : `Finished ${formatDate(medication.endOn!)}`;
  if (state.perDay) return `${state.givenToday} of ${state.perDay} given today`;
  if (state.nextOn) return state.due ? "Due today" : `Next dose ${formatDate(state.nextOn)}`;
  return "When needed";
}

export function MedicationList({ view, medications }: { view: HealthView; medications: MedicationItem[] }) {
  if (medications.length === 0) return <EmptyNote>No medications recorded.</EmptyNote>;
  return (
    <ul aria-label="Medications" className="divide-y">
      {medications.map((medication) => {
        const { state } = medication;
        return (
          <Row key={medication.id}>
            <div className="min-w-0">
              <p className="text-title-md break-words">{titled(view, medication.petId, medication.name)}</p>
              <p className="text-body-sm text-muted-foreground">
                {[medication.dose, FREQUENCIES[medication.frequency], medication.instructions].filter(Boolean).join(" • ")}
              </p>
              <p className={cn("text-body-sm", state.active && state.due ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {doseLine(medication)}
                {medication.lastGiven && (
                  <>
                    {" "}• Last given <LocalTime iso={medication.lastGiven.at} /> by {medication.lastGiven.by}
                  </>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {state.active ? (
                view.canLog && <GiveButton householdId={view.householdId} medicationId={medication.id} name={medication.name} />
              ) : (
                <Badge>{state.reason === "NOT_STARTED" ? "Not started" : "Finished"}</Badge>
              )}
              <Edit view={view}>
                <HealthDialog {...common(view)} kind="medication" id={medication.id} values={medicationValues(medication)} />
                <DeleteHealthButton householdId={view.householdId} kind="medication" id={medication.id} what={medication.name} />
              </Edit>
            </div>
          </Row>
        );
      })}
    </ul>
  );
}

export function VisitList({ view, visits }: { view: HealthView; visits: VisitItem[] }) {
  if (visits.length === 0) return <EmptyNote>No vet visits recorded.</EmptyNote>;
  return (
    <ul aria-label="Vet visits" className="divide-y">
      {visits.map((visit) => (
        <Row key={visit.id}>
          <div className="min-w-0">
            <p className="text-title-md break-words">{titled(view, visit.petId, visit.reason)}</p>
            <p className="text-body-sm text-muted-foreground">
              {[formatDate(visit.date), visit.clinic, visit.vet].filter(Boolean).join(" • ")}
            </p>
            {visit.outcome && <p className="text-body-sm break-words whitespace-pre-line">{visit.outcome}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {visit.costMinor !== null && <span className="text-title-md tabular-nums">{formatMoney(visit.costMinor, visit.currency)}</span>}
            <Edit view={view}>
              <HealthDialog {...common(view)} kind="visit" id={visit.id} values={visitValues(visit)} />
              <DeleteHealthButton householdId={view.householdId} kind="visit" id={visit.id} what="this visit" />
            </Edit>
          </div>
        </Row>
      ))}
    </ul>
  );
}

export function RecordList({ view, records }: { view: HealthView; records: RecordItem[] }) {
  if (records.length === 0) return <EmptyNote>No allergies, conditions or notes recorded.</EmptyNote>;
  return (
    <ul aria-label="Health notes" className="divide-y">
      {records.map((record) => (
        <Row key={record.id}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-title-md break-words">{titled(view, record.petId, record.title)}</p>
              <Badge tone={record.type === "ALLERGY" ? "warning" : "neutral"}>{RECORD_TYPES[record.type]}</Badge>
            </div>
            <p className="text-body-sm text-muted-foreground">{formatDate(record.date)}</p>
            {record.details && <p className="text-body-sm break-words whitespace-pre-line">{record.details}</p>}
          </div>
          <Edit view={view}>
            <HealthDialog {...common(view)} kind="record" id={record.id} values={recordValues(record)} />
            <DeleteHealthButton householdId={view.householdId} kind="record" id={record.id} what={record.title} />
          </Edit>
        </Row>
      ))}
    </ul>
  );
}

/** The chart and the measurements for one pet, newest first. */
export function WeightSection({ view, weights }: { view: HealthView; weights: WeightItem[] }) {
  const newest = [...weights].reverse();
  return (
    <SectionCard
      title="Weight"
      detail={newest[0] ? `${formatWeight(newest[0].grams)} on ${formatDate(newest[0].measuredOn)}` : undefined}
      action={view.canEdit && <HealthDialog {...common(view)} kind="weight" values={{ petId: view.petId ?? "", measuredOn: view.today, weight: "", unit: "kg" }} />}
    >
      {weights.length === 0 ? (
        <EmptyNote>No weights recorded.</EmptyNote>
      ) : (
        <>
          <WeightChart points={weights} />
          <ul aria-label="Weights" className="divide-y">
            {newest.slice(0, 10).map((weight) => (
              <Row key={weight.id} className="items-center">
                <span className="text-body-md">{formatDate(weight.measuredOn)}</span>
                <div className="flex items-center gap-1">
                  <span className="text-title-md tabular-nums">{formatWeight(weight.grams)}</span>
                  <Edit view={view}>
                    <HealthDialog {...common(view)} kind="weight" id={weight.id} values={weightValues(weight)} />
                    <DeleteHealthButton householdId={view.householdId} kind="weight" id={weight.id} what="this weight" />
                  </Edit>
                </div>
              </Row>
            ))}
          </ul>
        </>
      )}
    </SectionCard>
  );
}

/** "All pets" and one link per pet. */
export function PetFilter({ base, pets, current }: { base: string; pets: { id: string; name: string }[]; current?: string }) {
  if (pets.length < 2) return null;
  const chip = (active: boolean) =>
    cn(
      "inline-flex items-center rounded-full border px-3 py-1.5 text-label-lg whitespace-nowrap pointer-coarse:py-2.5",
      active ? "border-primary bg-primary-tint text-primary-tint-foreground" : "bg-card hover:bg-accent",
    );
  return (
    <nav aria-label="Choose a pet" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex gap-2">
        <li>
          <Link href={base as Route} className={chip(!current)} aria-current={!current ? "page" : undefined}>All pets</Link>
        </li>
        {pets.map((pet) => (
          <li key={pet.id}>
            <Link href={`${base}?pet=${pet.id}` as Route} className={chip(current === pet.id)} aria-current={current === pet.id ? "page" : undefined}>
              {pet.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
