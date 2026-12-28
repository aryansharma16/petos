"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { publishTheme, removeTheme } from "../actions";

type Seeds = { primary: string; secondary: string; tertiary: string };
type Theme = { id: string; name: string; seeds: Seeds };

const SEED_LABELS: Record<keyof Seeds, string> = { primary: "Primary", secondary: "Secondary", tertiary: "Tertiary" };

export function Swatches({ seeds }: { seeds: Seeds }) {
  return (
    <span className="flex">
      {(Object.keys(SEED_LABELS) as (keyof Seeds)[]).map((key) => (
        // The only place colors come from data: they are the theme being shown.
        <span key={key} className="size-6 rounded-full border-2 border-card first:ml-0 -ml-1.5" style={{ background: seeds[key] }} title={seeds[key]} />
      ))}
    </span>
  );
}

export function ThemeManager({ themes, builtIn }: { themes: Theme[]; builtIn: Theme[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [seeds, setSeeds] = useState<Seeds>({ primary: "#0f5238", secondary: "#4c6357", tertiary: "#713638" });
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function publish(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await publishTheme({ name, seeds });
      if (!result.ok) return setError(result.error);
      setError(null);
      setName("");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4 p-4 md:p-5">
        <div>
          <h2 className="text-title-lg">Publish a theme</h2>
          <p className="text-body-sm text-muted-foreground">
            Pick three colors; light and dark versions with readable text are made from them. Everyone sees it on their
            Appearance page.
          </p>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <form onSubmit={publish} className="grid gap-4" noValidate>
          <Field label="Name" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} />
          <div className="flex flex-wrap gap-4">
            {(Object.keys(SEED_LABELS) as (keyof Seeds)[]).map((key) => (
              <label key={key} className="flex cursor-pointer items-center gap-2 text-label-lg">
                <input
                  type="color"
                  value={seeds[key]}
                  onChange={(event) => setSeeds({ ...seeds, [key]: event.target.value })}
                  className="h-11 w-14 cursor-pointer rounded-md border border-outline bg-card p-1"
                />
                {SEED_LABELS[key]}
              </label>
            ))}
          </div>
          <Button type="submit" disabled={busy || !name.trim()} className="justify-self-start">
            {busy ? "Publishing…" : "Publish"}
          </Button>
        </form>
      </Card>

      <section className="grid gap-2">
        <h2 className="font-headline text-headline-sm">Published</h2>
        {themes.length === 0 ? (
          <Card className="px-6 py-10 text-center text-muted-foreground">No published themes yet.</Card>
        ) : (
          <ul className="grid gap-2">
            {themes.map((theme) => (
              <li key={theme.id}>
                <Card className="flex items-center justify-between gap-3 p-3 pl-4">
                  <span className="flex min-w-0 items-center gap-3">
                    <Swatches seeds={theme.seeds} />
                    <span className="truncate text-title-md">{theme.name}</span>
                  </span>
                  <ConfirmDialog
                    trigger={<Button variant="ghost" className="text-destructive">Remove</Button>}
                    title={`Remove ${theme.name}?`}
                    description="It disappears from the Appearance page. People using it keep its colors as their own."
                    confirmLabel="Remove"
                    action={() => removeTheme({ themeId: theme.id })}
                    onDone={() => router.refresh()}
                  />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-2">
        <h2 className="font-headline text-headline-sm">Built in</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {builtIn.map((theme) => (
            <li key={theme.id}>
              <Card className="flex items-center gap-3 p-3 pl-4">
                <Swatches seeds={theme.seeds} />
                <span className="truncate text-title-md">{theme.name}</span>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
