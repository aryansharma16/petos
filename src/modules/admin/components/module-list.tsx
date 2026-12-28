"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { Switch } from "@/components/ui/switch";
import { MODULE_STATE_INFO, MODULE_STATES, type ModuleState } from "@/server/access/modules";
import { saveModule } from "../actions";
import type { listModules } from "../service";
import { AudienceFields, draftOf, HouseholdNames, type AudienceDraft } from "./audience-fields";

type Module = Awaited<ReturnType<typeof listModules>>[number];

export const STATE_TONE = {
  ACTIVE: "success",
  BETA: "beta",
  DEV_ONLY: "info",
  MAINTENANCE: "warning",
  INACTIVE: "neutral",
} as const satisfies Record<ModuleState, string>;

export const STATE_LABEL: Record<ModuleState, string> = {
  ACTIVE: "Active",
  BETA: "Beta",
  DEV_ONLY: "In development",
  MAINTENANCE: "Maintenance",
  INACTIVE: "Off",
};

export function ModuleList({ modules }: { modules: Module[] }) {
  return (
    <ul className="grid gap-3">
      {modules.map((module) => (
        <li key={module.key}>
          <ModuleCard module={module} />
        </li>
      ))}
    </ul>
  );
}

function ModuleCard({ module }: { module: Module }) {
  const router = useRouter();
  const [state, setState] = useState<ModuleState>(module.state);
  const [beta, setBeta] = useState<AudienceDraft>(draftOf(module.beta));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState<ModuleState | null>(null);
  const [busy, start] = useTransition();
  const changed = state !== module.state || JSON.stringify(beta) !== JSON.stringify(draftOf(module.beta));

  function save(next: ModuleState, then?: () => void) {
    setSaved(false);
    start(async () => {
      const result = await saveModule({ key: module.key, state: next, beta });
      if (!result.ok) return setError(result.error);
      setError(null);
      setState(next);
      setSaved(true);
      then?.();
      router.refresh();
    });
  }

  const on = module.state !== "INACTIVE";
  return (
    <Card className="grid gap-4 p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title-lg">{module.label}</h2>
            <Badge tone={STATE_TONE[module.state]}>{STATE_LABEL[module.state]}</Badge>
          </div>
          <p className="font-mono text-mono-sm text-muted-foreground">{module.key}</p>
          {module.needs.length > 0 && (
            <p className="text-body-sm text-muted-foreground">Needs {module.needs.join(" and ")}; never more open than that.</p>
          )}
        </div>
        <Switch
          checked={on}
          disabled={busy}
          aria-label={`${module.label} enabled`}
          onCheckedChange={(next) => setConfirming(next ? module.restoreState : "INACTIVE")}
        />
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {saved && !changed && <Notice tone="success">Saved.</Notice>}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          save(state);
        }}
        className="grid max-w-xl gap-4"
      >
        <SelectField
          label="State"
          value={state}
          onChange={(event) => setState(event.target.value as ModuleState)}
          hint={MODULE_STATE_INFO[state]}
        >
          {MODULE_STATES.map((option) => (
            <option key={option} value={option}>{STATE_LABEL[option]}</option>
          ))}
        </SelectField>
        {state === "BETA" && (
          <div className="grid gap-2 rounded-md border p-3">
            <p className="text-body-sm text-muted-foreground">Developers and super admins always see beta modules. Who else?</p>
            <AudienceFields value={beta} onChange={setBeta} />
            <HouseholdNames households={module.beta.households} />
          </div>
        )}
        <Button type="submit" disabled={!changed || busy} className="justify-self-start">
          {busy ? "Saving…" : "Save"}
        </Button>
      </form>

      <Dialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <DialogContent
          title={confirming === "INACTIVE" ? `Turn off ${module.label}?` : `Turn on ${module.label}?`}
          description={
            confirming === "INACTIVE"
              ? "Its pages disappear for everyone, including you, and its actions are refused. Nothing saved in it is deleted."
              : `It goes back to “${STATE_LABEL[confirming ?? "ACTIVE"]}”: ${MODULE_STATE_INFO[confirming ?? "ACTIVE"]}.`
          }
        >
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => confirming && save(confirming, () => setConfirming(null))} disabled={busy}>
              {busy ? "Saving…" : confirming === "INACTIVE" ? "Turn off" : "Turn on"}
            </Button>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
