"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { optionsOf, type FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteActivity, saveActivity } from "../actions";
import { ACTIVITY_TYPES, activitySchema } from "../schema";

type Choice = { value: string; label: string };

function fields(subjects: Choice[]): FieldSpec[] {
  return [
    { name: "subject", label: "Who", kind: "select", options: [{ value: "", label: "Choose a pet or group" }, ...subjects] },
    { name: "type", label: "Activity", kind: "select", options: optionsOf(ACTIVITY_TYPES) },
    { name: "date", label: "Date", kind: "date" },
    { name: "time", label: "Time", kind: "time", hint: "Optional" },
    { name: "minutes", label: "Minutes", kind: "number", hint: "Optional", placeholder: "e.g. 45" },
    { name: "distance", label: "Distance in km", kind: "decimal", hint: "Optional", placeholder: "e.g. 2.5", showIf: (values) => values.type === "WALK" },
    { name: "notes", label: "Notes", kind: "textarea" },
  ];
}

export function ActivityDialog({
  householdId, subjects, values, id,
}: { householdId: string; subjects: Choice[]; values: Record<string, string>; id?: string }) {
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label="Edit activity"><Pencil aria-hidden /></Button>
        ) : (
          <Button><Plus aria-hidden />Log activity</Button>
        )
      }
      title={id ? "Edit activity" : "Log activity"}
      schema={activitySchema}
      fields={fields(subjects)}
      defaults={values}
      submitLabel={id ? "Save changes" : "Log activity"}
      onSubmit={(input) => saveActivity(householdId, { ...(input as Parameters<typeof saveActivity>[1]), id })}
    />
  );
}

export function DeleteActivityButton({ householdId, id, name }: { householdId: string; id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="text-destructive"><Trash2 aria-hidden /></Button>}
      title={`Delete ${name}?`}
      description="It is removed from the activity log for everyone."
      confirmLabel="Delete"
      action={() => deleteActivity(householdId, { id })}
      onDone={() => router.refresh()}
    />
  );
}
