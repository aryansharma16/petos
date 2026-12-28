"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogContent } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";

export type IssuedInvitation = { token: string; email: string; validDays: number };

/** Dialog content that shows a new link once. */
export function InviteLink({ invitation, onDone }: { invitation: IssuedInvitation; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const link = `${window.location.origin}/invite/${invitation.token}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the link and copy it yourself.");
    }
  }

  return (
    <DialogContent
      locked
      title="Send this link"
      description={`PetOS doesn't send emails, so share it yourself. It works once, for ${invitation.email} only, within ${invitation.validDays} days. It won't be shown again.`}
    >
      <div className="grid gap-4">
        {error && <Notice tone="error">{error}</Notice>}
        <output className="rounded-md bg-muted p-3 font-mono text-mono-sm break-all select-all">{link}</output>
        <div className="flex flex-wrap gap-2">
          <Button onClick={copy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button variant="outline" onClick={onDone}>Done</Button>
        </div>
      </div>
    </DialogContent>
  );
}
