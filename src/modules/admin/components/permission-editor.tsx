"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { savePermissions } from "../actions";

type Props = {
  scope: "app" | "household";
  role: string;
  label: string;
  hint: string;
  /** Permission key and what it allows, in display order. */
  options: { key: string; label: string }[];
  permissions: string[];
  defaults: string[];
};

const same = (a: string[], b: string[]) => a.length === b.length && a.every((item) => b.includes(item));

/** One role's permissions. Only differences from the defaults are stored. */
export function PermissionEditor({ scope, role, label, hint, options, permissions, defaults }: Props) {
  const router = useRouter();
  const [chosen, setChosen] = useState(permissions);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, start] = useTransition();

  function save(next: string[]) {
    setSaved(false);
    start(async () => {
      const result = await savePermissions({ scope, role, permissions: next } as Parameters<typeof savePermissions>[0]);
      if (!result.ok) return setError(result.error);
      setError(null);
      setChosen(next);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <Card className="grid gap-3 p-4 md:p-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-title-lg">{label}</h3>
          {!same(permissions, defaults) && <Badge tone="warning">Changed from default</Badge>}
        </div>
        <p className="text-body-sm text-muted-foreground">{hint}</p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {saved && same(chosen, permissions) && <Notice tone="success">Saved.</Notice>}
      <fieldset className="grid gap-1">
        <legend className="sr-only">Permissions for {label}</legend>
        {options.map((option) => (
          <label key={option.key} className="flex min-h-9 cursor-pointer items-start gap-3 py-1 pointer-coarse:min-h-11">
            <input
              type="checkbox"
              checked={chosen.includes(option.key)}
              onChange={(event) =>
                setChosen(event.target.checked ? [...chosen, option.key] : chosen.filter((key) => key !== option.key))
              }
              className="mt-0.5 size-4.5 shrink-0 accent-primary"
            />
            <span className="grid">
              <span className="text-body-md">{option.label}</span>
              <span className="font-mono text-mono-sm text-muted-foreground">{option.key}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save(chosen)} disabled={busy || same(chosen, permissions)}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button variant="ghost" onClick={() => save(defaults)} disabled={busy || same(permissions, defaults)}>
          Back to defaults
        </Button>
      </div>
    </Card>
  );
}
