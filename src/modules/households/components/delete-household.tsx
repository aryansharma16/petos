"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { leaveTo } from "@/modules/accounts/client";
import { deleteHousehold } from "../actions";

/** Typing the name keeps a slip of the finger from deleting everything. */
export function DeleteHousehold({ householdId, name }: { householdId: string; name: string }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function confirm() {
    start(async () => {
      const result = await deleteHousehold(householdId, { confirmName: typed });
      if (!result.ok) return setError(result.error);
      leaveTo("/");
    });
  }

  return (
    <Dialog onOpenChange={() => { setTyped(""); setError(null); }}>
      <DialogTrigger asChild>
        <Button variant="destructive" className="justify-self-start">Delete household</Button>
      </DialogTrigger>
      <DialogContent
        title={`Delete ${name}?`}
        description="Everyone loses access, pending invitations stop working, and its details are removed. This can't be undone."
      >
        <div className="grid gap-4">
          {error && <Notice tone="error">{error}</Notice>}
          <Field
            label="Type the household's name to confirm"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" onClick={confirm} disabled={busy || typed.trim() !== name}>
              {busy ? "Deleting…" : "Delete for everyone"}
            </Button>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
