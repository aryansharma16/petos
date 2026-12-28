"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LocalTime } from "@/components/local-time";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { APP_ROLE_INFO, APP_ROLES, type AppRole } from "@/server/access/permissions";
import { setAppRole, setUserStatus } from "../actions";
import type { listUsers } from "../service";

type User = Awaited<ReturnType<typeof listUsers>>["users"][number];

export function UserList({ users }: { users: User[] }) {
  const router = useRouter();
  if (users.length === 0) {
    return <Card className="px-6 py-12 text-center text-muted-foreground">No accounts match.</Card>;
  }
  return (
    <ul className="grid gap-3">
      {users.map((user) => (
        <li key={user.id}>
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-title-lg break-words">{user.name}</h2>
                {user.appRole !== "USER" && <Badge tone="primary">{APP_ROLE_INFO[user.appRole].label}</Badge>}
                {user.status === "SUSPENDED" && <Badge tone="destructive">Suspended</Badge>}
                {user.isYou && <Badge tone="secondary">You</Badge>}
              </div>
              <p className="text-body-md break-all text-muted-foreground">{user.email}</p>
              {user.joinedAt && (
                <p className="text-body-sm text-muted-foreground">Joined <LocalTime iso={user.joinedAt} dateOnly /></p>
              )}
            </div>
            {(user.canChangeRole || user.canSuspend) && (
            <div className="flex flex-wrap gap-2">
              {user.canChangeRole && <ChangeRole user={user} />}
              {user.canSuspend &&
                (user.status === "SUSPENDED" ? (
                  <ConfirmDialog
                    trigger={<Button variant="outline">Restore</Button>}
                    title={`Restore ${user.name}?`}
                    description="They can log in again with their password."
                    confirmLabel="Restore"
                    action={() => setUserStatus({ userId: user.id, status: "ACTIVE" })}
                    onDone={() => router.refresh()}
                  />
                ) : (
                  <ConfirmDialog
                    trigger={<Button variant="ghost" className="text-destructive">Suspend</Button>}
                    title={`Suspend ${user.name}?`}
                    description="They are logged out everywhere at once and can't log in until restored. Their households and records stay."
                    confirmLabel="Suspend"
                    action={() => setUserStatus({ userId: user.id, status: "SUSPENDED" })}
                    onDone={() => router.refresh()}
                  />
                ))}
            </div>
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}

function ChangeRole({ user }: { user: User }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<AppRole>(user.appRole);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function save() {
    start(async () => {
      const result = await setAppRole({ userId: user.id, appRole: role });
      if (!result.ok) return setError(result.error);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setRole(user.appRole);
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" aria-label={`Change role of ${user.name}`}>Role</Button>
      </DialogTrigger>
      <DialogContent title={`Role of ${user.name}`} description={user.email}>
        <div className="grid gap-4">
          {error && <Notice tone="error">{error}</Notice>}
          <SelectField
            label="Application role"
            value={role}
            onChange={(event) => setRole(event.target.value as AppRole)}
            hint={APP_ROLE_INFO[role].hint}
          >
            {APP_ROLES.map((option) => (
              <option key={option} value={option}>{APP_ROLE_INFO[option].label}</option>
            ))}
          </SelectField>
          {role === "SUPER_ADMIN" && user.appRole !== "SUPER_ADMIN" && (
            <Notice tone="warning">A super admin can do everything, including changing your own role.</Notice>
          )}
          <Button onClick={save} disabled={busy || role === user.appRole} className="justify-self-start">
            {busy ? "Saving…" : "Save role"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
