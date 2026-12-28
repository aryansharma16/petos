"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { formatDate } from "@/lib/dates";
import { removeMember, updateMember } from "../actions";
import { memberAccessSchema, ROLE_INFO } from "../schema";
import type { listMembers } from "../service";
import { AccessFields } from "./access-fields";

type Member = Awaited<ReturnType<typeof listMembers>>[number];

export function MemberList({ householdId, members, canManage }: { householdId: string; members: Member[]; canManage: boolean }) {
  return (
    <ul className="grid gap-3">
      {members.map((member) => (
        <li key={member.id}>
          <Card className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-title-lg break-words">{member.name}</h2>
                <Badge tone={member.role === "OWNER" ? "primary" : "neutral"}>{ROLE_INFO[member.role].label}</Badge>
                {member.isYou && <Badge tone="secondary">You</Badge>}
                {member.hasEnded && <Badge tone="warning">Access ended</Badge>}
              </div>
              {member.email && <p className="text-body-md break-all text-muted-foreground">{member.email}</p>}
              {member.accessEndsOn && (
                <p className="text-body-sm text-muted-foreground">Last day of access: {formatDate(member.accessEndsOn)}</p>
              )}
            </div>
            {canManage && !member.isYou && member.role !== "OWNER" && (
              <ManageMember householdId={householdId} member={member} role={member.role} />
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}

type Props = { householdId: string; member: Member; role: Exclude<Member["role"], "OWNER"> };

function ManageMember(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" aria-label={`Manage ${props.member.name}`}>Manage</Button>
      </DialogTrigger>
      <DialogContent title={props.member.name} description={props.member.email ?? undefined}>
        <ManageForm {...props} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ManageForm({ householdId, member, role, close }: Props & { close: () => void }) {
  const router = useRouter();
  const { control, register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(memberAccessSchema),
    defaultValues: { role, accessEndsOn: member.accessEndsOn ?? "" },
  });
  const { errors, isDirty, isSubmitting } = formState;
  const chosenRole = useWatch({ control, name: "role" });

  function done() {
    close();
    router.refresh();
  }

  const submit = handleSubmit(async (values) => {
    const result = await updateMember(householdId, { ...values, memberId: member.id });
    if (result.ok) done();
    else setError("root", { message: result.error });
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <AccessFields chosenRole={chosenRole} role={register("role")} accessEndsOn={register("accessEndsOn")} errors={errors} />
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="submit" disabled={!isDirty || isSubmitting}>{isSubmitting ? "Saving…" : "Save"}</Button>
        <ConfirmDialog
          trigger={<Button variant="ghost" className="text-destructive">Remove from household</Button>}
          title={`Remove ${member.name}?`}
          description="They lose access at once. Everything they added stays. You can invite them again."
          confirmLabel="Remove"
          action={() => removeMember(householdId, { memberId: member.id })}
          onDone={done}
        />
      </div>
    </form>
  );
}
