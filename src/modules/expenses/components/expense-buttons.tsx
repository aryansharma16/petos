"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { optionsOf, type FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteExpense, saveExpense } from "../actions";
import { EXPENSE_CATEGORIES, expenseSchema } from "../schema";

type Choice = { value: string; label: string };

function fields(subjects: Choice[], currency: string): FieldSpec[] {
  return [
    { name: "description", label: "What for", kind: "text", placeholder: "e.g. Grooming session" },
    { name: "amount", label: `Amount (${currency})`, kind: "amount", placeholder: "e.g. 1200" },
    { name: "category", label: "Category", kind: "select", options: optionsOf(EXPENSE_CATEGORIES) },
    { name: "date", label: "Date", kind: "date" },
    { name: "subject", label: "For", kind: "select", options: [{ value: "", label: "The whole household" }, ...subjects] },
  ];
}

export function ExpenseDialog({
  householdId, subjects, currency, values, id,
}: { householdId: string; subjects: Choice[]; currency: string; values: Record<string, string>; id?: string }) {
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${values.description}`}><Pencil aria-hidden /></Button>
        ) : (
          <Button><Plus aria-hidden />Add expense</Button>
        )
      }
      title={id ? "Edit expense" : "Add expense"}
      description={id ? undefined : "Vet visit costs are added on the Healthcare page and counted here."}
      schema={expenseSchema}
      fields={fields(subjects, currency)}
      defaults={values}
      submitLabel={id ? "Save changes" : "Add expense"}
      onSubmit={(input) => saveExpense(householdId, { ...(input as Parameters<typeof saveExpense>[1]), id })}
    />
  );
}

export function DeleteExpenseButton({ householdId, id, name }: { householdId: string; id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="text-destructive"><Trash2 aria-hidden /></Button>}
      title={`Delete ${name}?`}
      description="It is removed from the household's expenses for everyone."
      confirmLabel="Delete"
      action={() => deleteExpense(householdId, { id })}
      onDone={() => router.refresh()}
    />
  );
}
