"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { REGISTRATION_MODES, type RegistrationMode } from "@/server/access/modules";
import { saveSettings } from "../actions";

const LABELS: Record<RegistrationMode, string> = { OPEN: "Open", INVITE_ONLY: "Invitation only", CLOSED: "Closed" };

export function SettingsForm({ registration }: { registration: RegistrationMode }) {
  const router = useRouter();
  const [mode, setMode] = useState(registration);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, start] = useTransition();

  function save(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    start(async () => {
      const result = await saveSettings({ registration: mode });
      if (!result.ok) return setError(result.error);
      setError(null);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      {error && <Notice tone="error">{error}</Notice>}
      {saved && mode === registration && <Notice tone="success">Saved.</Notice>}
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-title-lg">Who can create an account</legend>
        {(Object.keys(REGISTRATION_MODES) as RegistrationMode[]).map((option) => (
          <label key={option} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 has-checked:border-primary has-checked:bg-primary-tint">
            <input
              type="radio"
              name="registration"
              value={option}
              checked={mode === option}
              onChange={() => setMode(option)}
              className="mt-0.5 size-4.5 shrink-0 accent-primary"
            />
            <span className="grid">
              <span className="text-title-md">{LABELS[option]}</span>
              <span className="text-body-sm text-muted-foreground">{REGISTRATION_MODES[option]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-body-sm text-muted-foreground">Existing accounts can always log in and accept invitations.</p>
      <Button type="submit" disabled={busy || mode === registration} className="justify-self-start">
        {busy ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
