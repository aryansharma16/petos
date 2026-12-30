"use client";

import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { optionsOf, type FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { REPEATS } from "@/lib/repeat";
import { completeReminder, deleteReminder, saveReminder } from "../actions";
import { reminderSchema } from "../schema";

export type Choice = { value: string; label: string };

type DialogProps = {
  householdId: string;
  /** "pet:<id>" and "group:<id>" choices. */
  subjects: Choice[];
  /** Whether a reminder can be for the whole household; not for people who see only some pets. */
  householdWide: boolean;
  members: Choice[];
  values: Record<string, string>;
  id?: string;
};

function fields({ subjects, householdWide, members }: Pick<DialogProps, "subjects" | "householdWide" | "members">): FieldSpec[] {
  return [
    { name: "title", label: "What needs doing", kind: "text", placeholder: "e.g. Clean the aquarium filter" },
    { name: "dueOn", label: "Date", kind: "date" },
    { name: "time", label: "Time", kind: "time", hint: "Optional" },
    { name: "repeat", label: "Repeat", kind: "select", options: optionsOf(REPEATS) },
    {
      name: "subject",
      label: "For",
      kind: "select",
      options: [...(householdWide ? [{ value: "", label: "The whole household" }] : []), ...subjects],
    },
    { name: "assigneeId", label: "Who does it", kind: "select", options: [{ value: "", label: "Anyone" }, ...members] },
    { name: "notes", label: "Notes", kind: "textarea" },
  ];
}

export function ReminderDialog({ householdId, values, id, ...choices }: DialogProps) {
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${values.title}`}>
            <Pencil aria-hidden />
          </Button>
        ) : (
          <Button>
            <Plus aria-hidden />
            Add reminder
          </Button>
        )
      }
      title={id ? "Edit reminder" : "Add reminder"}
      schema={reminderSchema}
      fields={fields(choices)}
      defaults={!choices.householdWide && !values.subject && choices.subjects[0] ? { ...values, subject: choices.subjects[0].value } : values}
      submitLabel={id ? "Save changes" : "Add reminder"}
      onSubmit={(input) => saveReminder(householdId, { ...(input as Parameters<typeof saveReminder>[1]), id })}
    />
  );
}

export function DoneButton({ householdId, id, dueOn, title }: { householdId: string; id: string; dueOn: string; title: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid justify-items-end gap-1">
      <Button
        variant="outline"
        disabled={busy}
        aria-label={`Mark ${title} as done`}
        onClick={() =>
          start(async () => {
            const result = await completeReminder(householdId, { id, dueOn });
            setError(result.ok ? null : result.error);
            router.refresh();
          })
        }
      >
        <Check aria-hidden />
        {busy ? "Saving…" : "Done"}
      </Button>
      {error && <p role="alert" className="max-w-56 text-right text-body-sm text-destructive">{error}</p>}
    </div>
  );
}

export function DeleteReminderButton({ householdId, id, title }: { householdId: string; id: string; title: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="icon" aria-label={`Delete ${title}`} className="text-destructive">
          <Trash2 aria-hidden />
        </Button>
      }
      title={`Delete ${title}?`}
      description="It disappears for everyone in the household, including any repeats."
      confirmLabel="Delete"
      action={() => deleteReminder(householdId, { id })}
      onDone={() => router.refresh()}
    />
  );
}
