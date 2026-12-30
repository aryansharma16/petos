"use client";

import { Droplets, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";
import { optionsOf, type FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteHabitat, deleteHabitatLog, saveHabitat, saveHabitatLog } from "../actions";
import { HABITAT_TYPES, habitatSchema, maintenanceSchema, READINGS, readingSchema, readingsFor, TASKS, type HabitatType } from "../schema";

type Choice = { value: string; label: string };

function habitatFields(residents: Choice[]): FieldSpec[] {
  return [
    { name: "name", label: "Name", kind: "text", placeholder: "e.g. Living room tank" },
    { name: "type", label: "Type", kind: "select", options: optionsOf(HABITAT_TYPES) },
    { name: "size", label: "Size", kind: "text", hint: "Optional", placeholder: "e.g. 120 litres" },
    ...(residents.length ? [{ name: "residents", label: "Who lives here", kind: "checkboxes" as const, options: residents }] : []),
    { name: "notes", label: "Notes", kind: "textarea", placeholder: "Equipment, plants, settings" },
  ];
}

export function HabitatDialog({
  householdId, residents, values, id,
}: { householdId: string; residents: Choice[]; values: Record<string, unknown>; id?: string }) {
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${values.name}`}><Pencil aria-hidden /></Button>
        ) : (
          <Button><Plus aria-hidden />Add habitat</Button>
        )
      }
      title={id ? "Edit habitat" : "Add habitat"}
      schema={habitatSchema}
      fields={habitatFields(residents)}
      defaults={values}
      submitLabel={id ? "Save changes" : "Add habitat"}
      onSubmit={(input) => saveHabitat(householdId, { ...(input as Parameters<typeof saveHabitat>[1]), id })}
    />
  );
}

export function ReadingDialog({ householdId, habitatId, name, type, today }: { householdId: string; habitatId: string; name: string; type: HabitatType; today: string }) {
  const keys = readingsFor(type);
  return (
    <RecordDialog
      trigger={<Button variant="outline" aria-label={`Record readings for ${name}`}><Droplets aria-hidden />Readings</Button>}
      title={`Readings for ${name}`}
      description="Fill in the ones you measured."
      schema={readingSchema}
      fields={[
        { name: "date", label: "Date", kind: "date" },
        { name: "time", label: "Time", kind: "time", hint: "Optional" },
        ...keys.map((key): FieldSpec => ({ name: key, label: READINGS[key].unit ? `${READINGS[key].label} (${READINGS[key].unit})` : READINGS[key].label, kind: "decimal" })),
        { name: "notes", label: "Notes", kind: "textarea" },
      ]}
      defaults={{ date: today, time: "", temperature: "", humidity: "", ph: "", ammonia: "", nitrite: "", nitrate: "", notes: "" }}
      submitLabel="Save readings"
      onSubmit={(input) => saveHabitatLog(householdId, { kind: "READING", habitatId, reading: input as never })}
    />
  );
}

export function MaintenanceDialog({ householdId, habitatId, name, today }: { householdId: string; habitatId: string; name: string; today: string }) {
  return (
    <RecordDialog
      trigger={<Button variant="outline" aria-label={`Log maintenance for ${name}`}><Wrench aria-hidden />Maintenance</Button>}
      title={`Maintenance for ${name}`}
      schema={maintenanceSchema}
      fields={[
        { name: "task", label: "What was done", kind: "select", options: optionsOf(TASKS) },
        { name: "date", label: "Date", kind: "date" },
        { name: "notes", label: "Notes", kind: "textarea", placeholder: "e.g. Changed 25%" },
      ]}
      defaults={{ task: "WATER_CHANGE", date: today, notes: "" }}
      submitLabel="Save"
      onSubmit={(input) => saveHabitatLog(householdId, { kind: "MAINTENANCE", habitatId, maintenance: input as never })}
    />
  );
}

export function DeleteHabitatButton({ householdId, id, name }: { householdId: string; id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="text-destructive"><Trash2 aria-hidden /></Button>}
      title={`Delete ${name}?`}
      description="The habitat and all its readings and maintenance are deleted for everyone. The animals living in it stay."
      confirmLabel="Delete"
      action={() => deleteHabitat(householdId, { id })}
      onDone={() => router.refresh()}
    />
  );
}

export function DeleteLogButton({ householdId, id, name }: { householdId: string; id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="text-destructive"><Trash2 aria-hidden /></Button>}
      title={`Delete ${name}?`}
      description="It is removed from the habitat's log for everyone."
      confirmLabel="Delete"
      action={() => deleteHabitatLog(householdId, { id })}
      onDone={() => router.refresh()}
    />
  );
}
