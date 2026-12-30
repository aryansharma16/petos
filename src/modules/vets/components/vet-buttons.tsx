"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteVet, saveVet } from "../actions";
import { vetSchema } from "../schema";

const FIELDS: FieldSpec[] = [
  { name: "name", label: "Vet or clinic", kind: "text", placeholder: "e.g. Dr. Sarah Patel" },
  { name: "clinic", label: "Clinic", kind: "text", hint: "Optional", placeholder: "e.g. Oakwood Animal Hospital" },
  { name: "phone", label: "Phone", kind: "text", placeholder: "e.g. +91 98765 43210" },
  { name: "emergencyPhone", label: "Emergency phone", kind: "text", hint: "Optional, if different" },
  { name: "emergency", label: "Open around the clock for emergencies", kind: "checkbox" },
  { name: "hours", label: "Opening hours", kind: "text", placeholder: "e.g. Mon–Sat 9:00–19:00" },
  { name: "address", label: "Address", kind: "textarea" },
  { name: "email", label: "Email", kind: "text" },
  { name: "website", label: "Website", kind: "text", placeholder: "https://" },
  { name: "notes", label: "Notes", kind: "textarea", placeholder: "e.g. Ask for Dr. Patel; parking at the back" },
];

export function VetDialog({ householdId, values, id }: { householdId: string; values: Record<string, unknown>; id?: string }) {
  return (
    <RecordDialog
      trigger={
        id ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${values.name}`}><Pencil aria-hidden /></Button>
        ) : (
          <Button><Plus aria-hidden />Add vet</Button>
        )
      }
      title={id ? "Edit vet" : "Add vet"}
      schema={vetSchema}
      fields={FIELDS}
      defaults={values}
      submitLabel={id ? "Save changes" : "Add vet"}
      onSubmit={(input) => saveVet(householdId, { ...(input as Parameters<typeof saveVet>[1]), id })}
    />
  );
}

export function DeleteVetButton({ householdId, id, name }: { householdId: string; id: string; name: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={<Button variant="ghost" size="icon" aria-label={`Delete ${name}`} className="text-destructive"><Trash2 aria-hidden /></Button>}
      title={`Delete ${name}?`}
      description="The contact is removed for everyone in the household. Vet visits already recorded stay."
      confirmLabel="Delete"
      action={() => deleteVet(householdId, { id })}
      onDone={() => router.refresh()}
    />
  );
}
