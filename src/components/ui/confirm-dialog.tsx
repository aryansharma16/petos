"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/server/action";
import { Button } from "./button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "./dialog";
import { Notice } from "./notice";

/** Asks before doing something that is hard to undo. Stays open and explains when it fails. */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  action,
  onDone,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<ActionResult<unknown>>;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function change(next: boolean) {
    setOpen(next);
    setError(null);
  }

  function confirm() {
    start(async () => {
      const result = await action();
      if (!result.ok) return setError(result.error);
      change(false);
      onDone();
    });
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description}>
        <div className="grid gap-4">
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" onClick={confirm} disabled={busy}>
              {busy ? "Working…" : confirmLabel}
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
