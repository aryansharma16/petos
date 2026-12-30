"use client";

import { Check, PackagePlus, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { optionsOf, type FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ActionResult } from "@/server/action";
import { deleteFood, deletePlan, logMeal, restockFood, saveFood, savePlan, undoMeal } from "../actions";
import { AMOUNT_UNITS } from "../logic";
import { FOOD_KINDS, foodSchema, planSchema, restockSchema } from "../schema";

type Choice = { value: string; label: string };
const units = optionsOf(AMOUNT_UNITS);

const FOOD_FIELDS: FieldSpec[] = [
  { name: "name", label: "Food", kind: "text", placeholder: "e.g. Orijen Six Fish" },
  { name: "brand", label: "Brand", kind: "text" },
  { name: "kind", label: "Type", kind: "select", options: optionsOf(FOOD_KINDS) },
  { name: "stock", label: "Amount left", kind: "decimal", placeholder: "e.g. 6.8" },
  { name: "stockUnit", label: "Unit", kind: "select", options: units, hint: "Count cans, sachets or scoops as pieces." },
  { name: "lowAt", label: "Warn when down to", kind: "decimal", hint: "Optional, in the same unit. You're also warned a week before it runs out." },
  { name: "kcal", label: "Calories", kind: "decimal", hint: "Optional: kcal per 100 g, per 100 ml, or per piece, from the packet." },
  { name: "notes", label: "Notes", kind: "textarea", placeholder: "Where to buy it, storage" },
];

export function FoodDialog({ householdId, values, id }: { householdId: string; values: Record<string, string>; id?: string }) {
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${values.name}`}><Pencil aria-hidden /></Button>
        ) : (
          <Button variant="outline"><Plus aria-hidden />Add food</Button>
        )
      }
      title={id ? "Edit food" : "Add food"}
      schema={foodSchema}
      fields={FOOD_FIELDS}
      defaults={values}
      submitLabel={id ? "Save changes" : "Add food"}
      onSubmit={(input) => saveFood(householdId, { ...(input as Parameters<typeof saveFood>[1]), id })}
    />
  );
}

export function RestockDialog({ householdId, foodId, name, unit }: { householdId: string; foodId: string; name: string; unit: string }) {
  return (
    <RecordDialog
      trigger={<Button variant="outline" aria-label={`Restock ${name}`}><PackagePlus aria-hidden />Restock</Button>}
      title={`Restock ${name}`}
      description="Added to what is left."
      schema={restockSchema}
      fields={[
        { name: "amount", label: "Amount bought", kind: "decimal", placeholder: "e.g. 11.4" },
        { name: "unit", label: "Unit", kind: "select", options: units },
      ]}
      defaults={{ amount: "", unit }}
      submitLabel="Add to stock"
      onSubmit={(input) => restockFood(householdId, { ...(input as Parameters<typeof restockFood>[1]), foodId })}
    />
  );
}

function planFields(subjects: Choice[], foods: Choice[]): FieldSpec[] {
  return [
    { name: "subject", label: "For", kind: "select", options: [{ value: "", label: "Choose a pet or group" }, ...subjects] },
    { name: "foodId", label: "Food", kind: "select", options: [{ value: "", label: "Choose a food" }, ...foods] },
    { name: "portion", label: "Each meal", kind: "decimal", placeholder: "e.g. 150" },
    { name: "portionUnit", label: "Unit", kind: "select", options: units, hint: "Use the food's own kind of unit: weight, volume or pieces." },
    { name: "portionLabel", label: "In your words", kind: "text", placeholder: "e.g. 1.5 cups", hint: "Optional. Shown instead of the amount." },
    { name: "times", label: "Meal times", kind: "text", placeholder: "e.g. 07:30, 18:00" },
    { name: "notes", label: "Notes", kind: "text", placeholder: "e.g. Allergy: chicken" },
    { name: "active", label: "Active", kind: "checkbox", hint: "Untick to pause the plan without deleting it." },
  ];
}

export function PlanDialog({
  householdId, subjects, foods, values, id,
}: { householdId: string; subjects: Choice[]; foods: Choice[]; values: Record<string, unknown>; id?: string }) {
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label="Edit feeding plan"><Pencil aria-hidden /></Button>
        ) : (
          <Button><Plus aria-hidden />Add feeding plan</Button>
        )
      }
      title={id ? "Edit feeding plan" : "Add feeding plan"}
      schema={planSchema}
      fields={planFields(subjects, foods)}
      defaults={values}
      submitLabel={id ? "Save changes" : "Add plan"}
      onSubmit={(input) => savePlan(householdId, { ...(input as Parameters<typeof savePlan>[1]), id })}
    />
  );
}

export function DeleteButton({
  householdId, kind, id, name,
}: { householdId: string; kind: "food" | "plan"; id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="text-destructive"><Trash2 aria-hidden /></Button>}
      title={`Delete ${name}?`}
      description={
        kind === "food"
          ? "It leaves the inventory for everyone in the household."
          : "The plan and its record of meals given are deleted for everyone. The food stock stays as it is."
      }
      confirmLabel="Delete"
      action={() => (kind === "food" ? deleteFood(householdId, { id }) : deletePlan(householdId, { id }))}
      onDone={() => router.refresh()}
    />
  );
}

/** "Fed" for a meal not yet logged; "Undo" for one that is. */
export function MealButton({ householdId, planId, time, logged, label }: { householdId: string; planId: string; time: string; logged: boolean; label: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(action: () => Promise<ActionResult<unknown>>) {
    start(async () => {
      const result = await action();
      setError(result.ok ? null : result.error);
      router.refresh();
    });
  }
  return (
    <div className="grid justify-items-end gap-1">
      {logged ? (
        <Button variant="ghost" disabled={busy} aria-label={`Undo ${label}`} onClick={() => run(() => undoMeal(householdId, { planId, time }))}>
          <Undo2 aria-hidden />
          Undo
        </Button>
      ) : (
        <Button variant="outline" disabled={busy} aria-label={`Log ${label}`} onClick={() => run(() => logMeal(householdId, { planId, time }))}>
          <Check aria-hidden />
          {busy ? "Saving…" : "Fed"}
        </Button>
      )}
      {error && <p role="alert" className="max-w-56 text-right text-body-sm text-destructive">{error}</p>}
    </div>
  );
}
