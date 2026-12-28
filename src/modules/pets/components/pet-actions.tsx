"use client";

import { Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import type { ActionResult } from "@/server/action";
import { archiveGroup, archivePet, deleteGroup, deletePet, restoreGroup, restorePet } from "../actions";
import { ARCHIVE_REASONS, type ArchiveReason } from "../schema";

type Props = {
  householdId: string;
  kind: "pet" | "group";
  id: string;
  name: string;
  archived: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

/** Archive, restore and delete, for a pet or a group. */
export function PetActions({ householdId, kind, id, name, archived, canEdit, canDelete }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const noun = kind === "pet" ? "pet" : "group";

  function run(action: () => Promise<ActionResult<unknown>>) {
    start(async () => {
      const result = await action();
      setError(result.ok ? null : result.error);
      if (result.ok) router.refresh();
    });
  }

  const restore = () => run(() => (kind === "pet" ? restorePet(householdId, { petId: id }) : restoreGroup(householdId, { groupId: id })));
  const remove = () => (kind === "pet" ? deletePet(householdId, { petId: id }) : deleteGroup(householdId, { groupId: id }));

  return (
    <div className="grid gap-3">
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        {canEdit &&
          (archived ? (
            <Button variant="outline" onClick={restore} disabled={busy}>
              <ArchiveRestore aria-hidden />
              Restore
            </Button>
          ) : kind === "pet" ? (
            <ArchivePet householdId={householdId} petId={id} name={name} />
          ) : (
            <ConfirmDialog
              trigger={<Button variant="outline"><Archive aria-hidden />Archive</Button>}
              title={`Archive ${name}?`}
              description="It moves out of the everyday lists. Its records stay, and you can restore it at any time."
              confirmLabel="Archive"
              action={() => archiveGroup(householdId, { groupId: id })}
              onDone={() => router.refresh()}
            />
          ))}
        {canDelete && (
          <ConfirmDialog
            trigger={<Button variant="ghost" className="text-destructive"><Trash2 aria-hidden />Delete</Button>}
            title={`Delete ${name}?`}
            description={`The ${noun} disappears for everyone in the household. To keep its records, archive it instead.`}
            confirmLabel="Delete"
            action={remove}
            onDone={() => router.push(householdPath(householdId, kind === "pet" ? "pets" : "groups"))}
          />
        )}
      </div>
    </div>
  );
}

function ArchivePet({ householdId, petId, name }: { householdId: string; petId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ArchiveReason>("PASSED_AWAY");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function confirm() {
    start(async () => {
      const result = await archivePet(householdId, { petId, reason });
      if (!result.ok) return setError(result.error);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); setError(null); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><Archive aria-hidden />Archive</Button>
      </DialogTrigger>
      <DialogContent
        title={`Archive ${name}?`}
        description="For a pet who has passed away or moved on. Their records stay, and you can restore them at any time."
      >
        <div className="grid gap-4">
          {error && <Notice tone="error">{error}</Notice>}
          <SelectField label="Reason" value={reason} onChange={(event) => setReason(event.target.value as ArchiveReason)}>
            {Object.entries(ARCHIVE_REASONS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </SelectField>
          <div className="flex flex-wrap gap-2">
            <Button onClick={confirm} disabled={busy}>{busy ? "Archiving…" : "Archive"}</Button>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
