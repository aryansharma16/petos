"use client";

import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { optionsOf, type FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteHealthItem, giveMedication, saveHealthItem } from "../actions";
import type { FormValues } from "../form-values";
import {
  FREQUENCIES,
  HEALTH_KINDS,
  medicationSchema,
  RECORD_TYPES,
  recordSchema,
  vaccinationSchema,
  visitSchema,
  WEIGHT_UNITS,
  weightSchema,
  type HealthKind,
} from "../schema";

export type PetOption = { id: string; name: string };

const SCHEMAS = {
  vaccination: vaccinationSchema,
  visit: visitSchema,
  medication: medicationSchema,
  record: recordSchema,
  weight: weightSchema,
};

function fieldsFor(kind: HealthKind, pets: PetOption[], { currency, showCosts }: { currency: string; showCosts: boolean }): FieldSpec[] {
  const pet: FieldSpec = {
    name: "petId",
    label: "Pet",
    kind: "select",
    options: [...(pets.length === 1 ? [] : [{ value: "", label: "Choose a pet" }]), ...pets.map((p) => ({ value: p.id, label: p.name }))],
  };
  const clinic: FieldSpec = { name: "clinic", label: "Clinic", kind: "text", placeholder: "e.g. Oakwood Veterinary Clinic" };
  const vet: FieldSpec = { name: "vet", label: "Vet", kind: "text", placeholder: "e.g. Dr. Patel" };
  switch (kind) {
    case "vaccination":
      return [
        pet,
        { name: "vaccine", label: "Vaccine", kind: "text", placeholder: "e.g. Rabies (3-year)" },
        { name: "givenOn", label: "Given on", kind: "date" },
        { name: "nextDueOn", label: "Next dose due", kind: "date", hint: "Leave empty if no booster is needed. It then shows in Reminders when due." },
        clinic, vet,
        { name: "notes", label: "Notes", kind: "textarea", placeholder: "Batch number, reactions, anything worth knowing" },
      ];
    case "visit":
      return [
        pet,
        { name: "date", label: "Date", kind: "date" },
        { name: "reason", label: "Reason", kind: "text", placeholder: "e.g. Annual check-up" },
        clinic, vet,
        { name: "outcome", label: "Outcome", kind: "textarea", placeholder: "What the vet found and advised" },
        ...(showCosts ? [{ name: "cost", label: `Cost (${currency})`, kind: "amount", placeholder: "e.g. 1200.50" } as FieldSpec] : []),
      ];
    case "medication":
      return [
        pet,
        { name: "name", label: "Medication", kind: "text", placeholder: "e.g. Simparica Trio" },
        { name: "dose", label: "Dose", kind: "text", placeholder: "e.g. 1 tablet, 0.5 ml" },
        { name: "frequency", label: "How often", kind: "select", options: optionsOf(FREQUENCIES) },
        { name: "instructions", label: "Instructions", kind: "text", placeholder: "e.g. With the evening meal" },
        { name: "startOn", label: "First day", kind: "date" },
        { name: "endOn", label: "Last day", kind: "date", hint: "Leave empty while it is ongoing." },
      ];
    case "record":
      return [
        pet,
        { name: "type", label: "Type", kind: "select", options: optionsOf(RECORD_TYPES) },
        { name: "date", label: "Date", kind: "date" },
        { name: "title", label: "Title", kind: "text", placeholder: "e.g. Chicken allergy" },
        { name: "details", label: "Details", kind: "textarea" },
      ];
    case "weight":
      return [
        pet,
        { name: "measuredOn", label: "Measured on", kind: "date" },
        { name: "weight", label: "Weight", kind: "decimal", placeholder: "e.g. 12.5" },
        { name: "unit", label: "Unit", kind: "select", options: optionsOf(WEIGHT_UNITS) },
      ];
  }
}

const ADD_LABELS: Record<HealthKind, string> = {
  vaccination: "Add vaccination",
  visit: "Add vet visit",
  medication: "Add medication",
  record: "Add health note",
  weight: "Add weight",
};

type DialogProps = {
  householdId: string;
  kind: HealthKind;
  pets: PetOption[];
  currency: string;
  showCosts: boolean;
  values: FormValues;
  /** Set when editing an existing entry. */
  id?: string;
  /** The button's text; defaults to "Add …" or an edit icon. */
  label?: string;
  variant?: "primary" | "outline" | "ghost";
};

/** Adds or edits one health entry. */
export function HealthDialog({ householdId, kind, pets, currency, showCosts, values, id, label, variant }: DialogProps) {
  const name = HEALTH_KINDS[kind].toLowerCase();
  const trigger = id ? (
    <Button variant={variant ?? "ghost"} size={label ? "default" : "icon"} aria-label={label ? undefined : `Edit ${name}`}>
      <Pencil aria-hidden />
      {label}
    </Button>
  ) : (
    <Button variant={variant ?? "outline"}>
      <Plus aria-hidden />
      {label ?? ADD_LABELS[kind]}
    </Button>
  );
  return (
    <RecordDialog
      trigger={trigger}
      title={id ? `Edit ${name}` : ADD_LABELS[kind]}
      schema={SCHEMAS[kind]}
      fields={fieldsFor(kind, pets, { currency, showCosts })}
      defaults={pets.length === 1 && !values.petId ? { ...values, petId: pets[0].id } : values}
      submitLabel={id ? "Save changes" : "Save"}
      onSubmit={(input) => saveHealthItem(householdId, { ...input, kind, id } as Parameters<typeof saveHealthItem>[1])}
    />
  );
}

export function DeleteHealthButton({ householdId, kind, id, what }: { householdId: string; kind: HealthKind; id: string; what: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon" aria-label={`Delete ${what}`} className="text-destructive">
          <Trash2 aria-hidden />
        </Button>
      }
      title={`Delete ${what}?`}
      description={
        kind === "medication"
          ? "The medication and the record of every dose given are deleted for everyone in the household."
          : "It is deleted for everyone in the household."
      }
      confirmLabel="Delete"
      action={() => deleteHealthItem(householdId, { kind, id })}
      onDone={() => router.refresh()}
    />
  );
}

/** Records one dose as given now. */
export function GiveButton({ householdId, medicationId, name }: { householdId: string; medicationId: string; name: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid justify-items-end gap-1">
      <Button
        variant="outline"
        disabled={busy}
        aria-label={`Mark ${name} as given`}
        onClick={() =>
          start(async () => {
            const result = await giveMedication(householdId, { medicationId });
            setError(result.ok ? null : result.error);
            if (result.ok) router.refresh();
          })
        }
      >
        <Check aria-hidden />
        {busy ? "Saving…" : "Given"}
      </Button>
      {error && <p role="alert" className="text-body-sm text-destructive">{error}</p>}
    </div>
  );
}
