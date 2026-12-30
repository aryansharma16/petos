"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { optionsOf, type FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deletePaper, savePaper } from "../actions";
import { PREMIUM_EVERY, TRAVEL_TYPES, type PaperKind } from "../logic";
import { insuranceSchema, travelSchema } from "../schema";

type Choice = { value: string; label: string };

function insuranceFields(pets: Choice[], currency: string, showMoney: boolean): FieldSpec[] {
  return [
    { name: "petId", label: "Pet", kind: "select", options: [{ value: "", label: "Choose a pet" }, ...pets] },
    { name: "provider", label: "Insurer", kind: "text", placeholder: "e.g. Bajaj Allianz" },
    { name: "plan", label: "Plan", kind: "text", hint: "Optional" },
    { name: "reference", label: "Policy number", kind: "text" },
    { name: "startsOn", label: "Starts", kind: "date" },
    { name: "endsOn", label: "Ends", kind: "date", hint: "You're warned 30 days before." },
    ...(showMoney
      ? ([
          { name: "premium", label: `Premium (${currency})`, kind: "amount", hint: "Optional" },
          { name: "premiumEvery", label: "Paid", kind: "select", options: optionsOf(PREMIUM_EVERY) },
        ] satisfies FieldSpec[])
      : []),
    { name: "phone", label: "Claims phone", kind: "text" },
    { name: "notes", label: "Notes", kind: "textarea", placeholder: "What it covers, the excess" },
  ];
}

function travelFields(pets: Choice[]): FieldSpec[] {
  return [
    { name: "petId", label: "Pet", kind: "select", options: [{ value: "", label: "Choose a pet" }, ...pets] },
    { name: "travelType", label: "Paper", kind: "select", options: optionsOf(TRAVEL_TYPES) },
    { name: "reference", label: "Number", kind: "text", hint: "Optional" },
    { name: "issuer", label: "Issued by", kind: "text", placeholder: "e.g. Dr. Patel, Oakwood" },
    { name: "startsOn", label: "Issued", kind: "date" },
    { name: "endsOn", label: "Valid until", kind: "date", hint: "You're warned 30 days before." },
    { name: "notes", label: "Notes", kind: "textarea", placeholder: "e.g. For the trip to the UK in May" },
  ];
}

type DialogProps = {
  householdId: string;
  kind: PaperKind;
  pets: Choice[];
  currency: string;
  showMoney: boolean;
  values: Record<string, string>;
  id?: string;
};

export function PaperDialog({ householdId, kind, pets, currency, showMoney, values, id }: DialogProps) {
  const insurance = kind === "INSURANCE";
  const noun = insurance ? "insurance" : "travel paper";
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${noun}`}><Pencil aria-hidden /></Button>
        ) : (
          <Button variant="outline"><Plus aria-hidden />Add {noun}</Button>
        )
      }
      title={id ? `Edit ${noun}` : `Add ${noun}`}
      schema={insurance ? insuranceSchema : travelSchema}
      fields={insurance ? insuranceFields(pets, currency, showMoney) : travelFields(pets)}
      defaults={values}
      submitLabel={id ? "Save changes" : "Add"}
      onSubmit={(input) => savePaper(householdId, { kind, id, paper: input } as Parameters<typeof savePaper>[1])}
    />
  );
}

export function DeletePaperButton({ householdId, id, name }: { householdId: string; id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="text-destructive"><Trash2 aria-hidden /></Button>}
      title={`Delete ${name}?`}
      description="It is removed for everyone in the household."
      confirmLabel="Delete"
      action={() => deletePaper(householdId, { id })}
      onDone={() => router.refresh()}
    />
  );
}
