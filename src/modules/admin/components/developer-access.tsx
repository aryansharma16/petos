"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { addDeveloper, setAppRole } from "../actions";

type Developer = { id: string; name: string; email: string };

export function DeveloperAccess({ developers }: { developers: Developer[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function add(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await addDeveloper({ email });
      if (!result.ok) return setError(result.error);
      setError(null);
      setEmail("");
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4 p-4 md:p-5">
        <h2 className="text-title-lg">Add a developer</h2>
        {error && <Notice tone="error">{error}</Notice>}
        <form onSubmit={add} className="flex flex-wrap items-end gap-2" noValidate>
          <div className="min-w-0 flex-1 basis-60">
            <Field label="Email of an existing account" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" className="h-11 pointer-coarse:h-11" disabled={busy || !email.trim()}>
            {busy ? "Adding…" : "Add"}
          </Button>
        </form>
      </Card>
      {developers.length === 0 ? (
        <Card className="px-6 py-12 text-center text-muted-foreground">No developers yet.</Card>
      ) : (
        <ul className="grid gap-3">
          {developers.map((developer) => (
            <li key={developer.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h3 className="text-title-lg break-words">{developer.name}</h3>
                  <p className="text-body-md break-all text-muted-foreground">{developer.email}</p>
                </div>
                <ConfirmDialog
                  trigger={<Button variant="ghost" className="text-destructive">Remove access</Button>}
                  title={`Remove developer access from ${developer.name}?`}
                  description="They become an ordinary user and stop seeing modules that are still being built."
                  confirmLabel="Remove"
                  action={() => setAppRole({ userId: developer.id, appRole: "USER" })}
                  onDone={() => router.refresh()}
                />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
