"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField } from "@/components/ui/field";
import { transferOwnership } from "../actions";

type Candidate = { id: string; name: string; email: string | null };

export function TransferOwnership({ householdId, candidates }: { householdId: string; candidates: Candidate[] }) {
  const router = useRouter();
  const [chosenId, setChosenId] = useState("");
  const chosen = candidates.find(({ id }) => id === chosenId);

  if (candidates.length === 0) {
    return <p className="text-muted-foreground">Nobody else is in this household yet. Invite someone first.</p>;
  }
  return (
    <>
      <SelectField label="New owner" value={chosenId} onChange={(event) => setChosenId(event.target.value)}>
        <option value="">Choose a member</option>
        {candidates.map(({ id, name, email }) => (
          <option key={id} value={id}>{email ? `${name} (${email})` : name}</option>
        ))}
      </SelectField>
      <ConfirmDialog
        trigger={<Button variant="outline" className="justify-self-start" disabled={!chosen}>Hand over</Button>}
        title={`Make ${chosen?.name} the owner?`}
        description="Only they can give ownership back to you."
        confirmLabel="Hand over ownership"
        action={() => transferOwnership(householdId, { memberId: chosenId })}
        onDone={() => router.refresh()}
      />
    </>
  );
}
