"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { leaveTo } from "@/modules/accounts/client";
import { acceptInvitation } from "../actions";

export function AcceptInvitation({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    const result = await acceptInvitation({ token });
    if (result.ok) return leaveTo(`/h/${result.data.householdId}/overview`);
    setError(result.error);
    setBusy(false);
  }

  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      <Button onClick={accept} disabled={busy} className="h-11">
        {busy ? "Joining…" : "Join household"}
      </Button>
    </>
  );
}
