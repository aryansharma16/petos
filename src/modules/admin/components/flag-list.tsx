"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Switch } from "@/components/ui/switch";
import { saveFlag } from "../actions";
import type { listFlags } from "../service";
import { AudienceFields, draftOf, HouseholdNames } from "./audience-fields";

type Flag = Awaited<ReturnType<typeof listFlags>>[number];

export function FlagList({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) {
    return <Card className="px-6 py-12 text-center text-muted-foreground">No feature flags yet.</Card>;
  }
  return (
    <ul className="grid gap-3">
      {flags.map((flag) => (
        <li key={flag.key}>
          <FlagCard flag={flag} />
        </li>
      ))}
    </ul>
  );
}

function initial(flag: Flag) {
  return {
    defaultOn: flag.defaultOn,
    allow: draftOf(flag.allow),
    block: draftOf({ emails: flag.block.emails, households: flag.block.households }),
  };
}

function FlagCard({ flag }: { flag: Flag }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => initial(flag));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, start] = useTransition();
  const changed = JSON.stringify(draft) !== JSON.stringify(initial(flag));

  function save() {
    setSaved(false);
    start(async () => {
      const result = await saveFlag({
        key: flag.key,
        defaultOn: draft.defaultOn,
        allow: draft.allow,
        block: { emails: draft.block.emails, householdIds: draft.block.householdIds },
      });
      if (!result.ok) return setError(result.error);
      setError(null);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <Card className="grid gap-4 p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title-lg">{flag.label}</h2>
            <Badge tone={flag.defaultOn ? "success" : "neutral"}>{flag.defaultOn ? "On for everyone" : "Off by default"}</Badge>
          </div>
          <p className="font-mono text-mono-sm text-muted-foreground">{flag.key}</p>
          <p className="mt-1 text-body-md text-muted-foreground">{flag.description}</p>
          {flag.module && <p className="text-body-sm text-muted-foreground">Only works where {flag.module} is open.</p>}
        </div>
        <Switch
          checked={draft.defaultOn}
          aria-label={`${flag.label} on by default`}
          onCheckedChange={(defaultOn) => setDraft({ ...draft, defaultOn })}
        />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {saved && !changed && <Notice tone="success">Saved.</Notice>}
      <details className="rounded-md border" open={flag.allow.emails.length + flag.allow.households.length + flag.allow.appRoles.length > 0 || undefined}>
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-label-lg">Always on for</summary>
        <div className="grid gap-2 border-t p-3">
          <AudienceFields value={draft.allow} onChange={(allow) => setDraft({ ...draft, allow })} />
          <HouseholdNames households={flag.allow.households} />
        </div>
      </details>
      <details className="rounded-md border" open={flag.block.emails.length + flag.block.households.length > 0 || undefined}>
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-label-lg">Always off for</summary>
        <div className="grid gap-2 border-t p-3">
          <p className="text-body-sm text-muted-foreground">Blocking wins over everything above.</p>
          <AudienceFields roles={false} value={draft.block} onChange={(block) => setDraft({ ...draft, block })} />
          <HouseholdNames households={flag.block.households} />
        </div>
      </details>
      <Button onClick={save} disabled={!changed || busy} className="justify-self-start">
        {busy ? "Saving…" : "Save"}
      </Button>
    </Card>
  );
}
