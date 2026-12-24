"use client";

import { Check, Copy, KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LocalTime } from "@/components/local-time";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { dismissPasswordRequest, issueTemporaryPassword } from "../actions";

type Request = {
  id: string;
  name: string;
  email: string;
  requestedAt: string;
  memberSince: string;
  canHandle: boolean;
};

type Issued = { name: string; email: string; password: string; validHours: number };

export function PasswordRequests({ requests }: { requests: Request[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [selected, setSelected] = useState<Request | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setSelected(null);
    setIssued(null);
    setConfirmed(false);
    setCopied(false);
    setError(null);
    router.refresh();
  }

  function issue() {
    start(async () => {
      const result = await issueTemporaryPassword({ requestId: selected!.id });
      if (result.ok) setIssued(result.data);
      setError(result.ok ? null : result.error);
    });
  }

  function dismiss(request: Request) {
    start(async () => {
      const result = await dismissPasswordRequest({ requestId: request.id });
      setError(result.ok ? null : result.error);
      router.refresh();
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(issued!.password);
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the password and copy it yourself.");
    }
  }

  return (
    <>
      {error && !selected && <Notice tone="error">{error}</Notice>}
      {requests.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <KeyRound className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="font-headline text-headline-sm">No one is waiting</h2>
          <p className="text-muted-foreground">Requests from the “Forgot password” page appear here.</p>
        </Card>
      ) : (
        <ul className="grid gap-3">
          {requests.map((request) => (
            <li key={request.id}>
              <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
                <div className="min-w-0">
                  <h2 className="truncate text-title-lg">{request.name}</h2>
                  <p className="text-body-md break-all text-muted-foreground">{request.email}</p>
                  <p className="mt-1 text-body-sm text-muted-foreground">
                    Asked <LocalTime iso={request.requestedAt} /> · Joined <LocalTime iso={request.memberSince} dateOnly />
                  </p>
                </div>
                {request.canHandle ? (
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => setSelected(request)} disabled={busy}>
                      Issue temporary password
                    </Button>
                    <Button variant="ghost" onClick={() => dismiss(request)} disabled={busy}>
                      Dismiss
                    </Button>
                  </div>
                ) : (
                  <p className="text-body-sm text-muted-foreground">Another super admin must handle this.</p>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && close()}>
        {issued ? (
          <DialogContent
            locked
            title="Temporary password"
            description={`Give this to ${issued.name} (${issued.email}) privately. It works for ${issued.validHours} hours and won't be shown again.`}
          >
            <div className="grid gap-4">
              {error && <Notice tone="error">{error}</Notice>}
              <output className="rounded-md bg-muted p-4 text-center font-mono text-lg tracking-wide break-all select-all">
                {issued.password}
              </output>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={copy}>
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button onClick={close}>I&apos;ve saved it</Button>
              </div>
            </div>
          </DialogContent>
        ) : (
          <DialogContent
            title="Issue a temporary password?"
            description={`${selected?.name} will be logged out everywhere, and their old password will stop working.`}
          >
            <div className="grid gap-4">
              {error && <Notice tone="error">{error}</Notice>}
              <label className="flex cursor-pointer items-start gap-3 rounded-md border p-3">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-primary"
                />
                <span>
                  I called or messaged this person on a number I already know, and they confirmed they asked for this.
                </span>
              </label>
              <Button onClick={issue} disabled={!confirmed || busy} className="justify-self-start">
                {busy ? "Working…" : "Issue password"}
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
