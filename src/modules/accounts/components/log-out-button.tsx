"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { callAuth, leaveTo } from "../client";

export function LogOutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logOut() {
    setBusy(true);
    const problem = await callAuth("sign-out");
    if (!problem) return leaveTo("/login");
    setError(problem);
    setBusy(false);
  }

  return (
    <div className="grid justify-items-start gap-3">
      {error && <Notice tone="error">{error}</Notice>}
      <Button variant="outline" onClick={logOut} disabled={busy}>
        <LogOut aria-hidden />
        Log out
      </Button>
    </div>
  );
}
