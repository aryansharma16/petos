"use client";

import { Check, Monitor, Moon, RotateCcw, Sun } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { CUSTOM_THEME, DEFAULT_APPEARANCE, hexColor, publishedThemeId } from "@/theme/appearance";
import { PRESETS } from "@/theme/presets";
import type { Seeds } from "@/theme/tokens";
import { setAppearance, useAppearance } from "@/theme/use-appearance";

const modes = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

const seedFields = [
  { key: "primary", label: "Primary", hint: "Buttons, links and highlights" },
  { key: "secondary", label: "Secondary", hint: "Supporting areas" },
  { key: "tertiary", label: "Tertiary", hint: "Accents" },
] as const;

const choiceClass =
  "cursor-pointer rounded-md border bg-card transition-colors duration-150 hover:bg-accent aria-checked:border-primary aria-checked:ring-1 aria-checked:ring-primary";

type Choice = { id: string; name: string; seeds: Seeds };

/** `published` are the themes admins published, next to the built-in presets. */
export function AppearanceForm({ published = [] }: { published?: Choice[] }) {
  const { mode, theme, seeds } = useAppearance();
  const choices: Choice[] = [
    ...PRESETS,
    ...published.map((choice) => ({ ...choice, id: publishedThemeId(choice.id) })),
  ];
  const setSeed = (key: keyof Seeds, value: string) =>
    setAppearance({ theme: CUSTOM_THEME, seeds: { ...seeds, [key]: value } });

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px] lg:gap-6">
      <div className="grid gap-4 lg:gap-6">
        <Card className="p-5">
          <h2 className="text-title-lg">Mode</h2>
          <div role="radiogroup" aria-label="Mode" className="mt-3 grid grid-cols-3 gap-2">
            {modes.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => setAppearance({ mode: value })}
                className={cn(choiceClass, "flex h-11 items-center justify-center gap-2 text-label-lg")}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-title-lg">Theme</h2>
          <div role="radiogroup" aria-label="Theme" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {choices.map((preset) => (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={theme === preset.id}
                onClick={() => setAppearance({ theme: preset.id, seeds: preset.seeds })}
                className={cn(choiceClass, "p-3 text-left")}
              >
                <span className="flex h-8 overflow-hidden rounded-sm" aria-hidden>
                  {Object.values(preset.seeds).map((color, index) => (
                    <span key={index} className="flex-1" style={{ background: color }} />
                  ))}
                </span>
                <span className="mt-2 flex min-h-5 items-center justify-between gap-1 text-label-lg">
                  <span className="truncate">{preset.name}</span>
                  {theme === preset.id && <Check className="size-4 text-primary" aria-hidden />}
                </span>
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-title-lg">Your colors</h2>
            {theme === CUSTOM_THEME && <Badge tone="primary">In use</Badge>}
          </div>
          <p className="mt-1 text-body-sm text-muted-foreground">
            Pick any three colors. Very light ones are darkened where needed so text stays readable.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {seedFields.map(({ key, label, hint }) => (
              <SeedField
                key={key}
                label={label}
                hint={hint}
                value={seeds[key]}
                onChange={(value) => setSeed(key, value)}
              />
            ))}
          </div>
        </Card>

        <Button
          variant="outline"
          className="justify-self-start"
          onClick={() => setAppearance(DEFAULT_APPEARANCE)}
        >
          <RotateCcw aria-hidden />
          Reset to default
        </Button>
      </div>

      <Preview />
    </div>
  );
}

function SeedField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  // Follow changes made elsewhere (picker, preset, reset) without rebuilding the inputs.
  if (value !== shown) {
    setShown(value);
    if (text.toLowerCase() !== value) setText(value);
  }
  const valid = hexColor.safeParse(text).success;

  return (
    <div className="grid gap-1.5">
      <span className="text-label-lg">{label}</span>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-12 shrink-0 cursor-pointer rounded-md border border-outline bg-card p-1"
        />
        <input
          type="text"
          aria-label={`${label} color code`}
          aria-invalid={!valid}
          spellCheck={false}
          maxLength={7}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (hexColor.safeParse(event.target.value).success) onChange(event.target.value.toLowerCase());
          }}
          className="h-11 w-full min-w-0 rounded-md border border-outline bg-card px-3 font-mono text-base uppercase aria-invalid:border-destructive md:text-mono-sm"
        />
      </div>
      <span className={cn("text-body-sm", valid ? "text-muted-foreground" : "text-destructive")}>
        {valid ? hint : "Use a color like #0F5238"}
      </span>
    </div>
  );
}

function Preview() {
  return (
    <Card className="p-5 lg:sticky lg:top-24">
      <h2 className="text-title-lg">Preview</h2>
      <div className="mt-3 grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Button>Save changes</Button>
          <Button variant="outline">Export</Button>
          <Button variant="destructive">Remove pet</Button>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-label-md">
          <span className="rounded-md bg-primary py-4 text-primary-foreground">Primary</span>
          <span className="rounded-md bg-secondary py-4 text-secondary-foreground">Secondary</span>
          <span className="rounded-md bg-tertiary py-4 text-tertiary-foreground">Tertiary</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="primary">Primary</Badge>
          <Badge tone="secondary">Secondary</Badge>
          <Badge tone="tertiary">Tertiary</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="success">Active</Badge>
          <Badge tone="warning">Due soon</Badge>
          <Badge tone="info">Group</Badge>
          <Badge tone="beta">Beta</Badge>
          <Badge tone="destructive">Overdue</Badge>
        </div>
      </div>
    </Card>
  );
}
