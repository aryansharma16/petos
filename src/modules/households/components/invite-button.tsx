"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { inviteMember } from "../actions";
import { inviteSchema } from "../schema";
import { AccessFields } from "./access-fields";
import { InviteLink, type IssuedInvitation } from "./invite-link";

export function InviteButton({ householdId }: { householdId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<IssuedInvitation | null>(null);

  function change(next: boolean) {
    setOpen(next);
    if (!next && issued) {
      setIssued(null);
      router.refresh();
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden />
          Invite
        </Button>
      </DialogTrigger>
      {issued ? (
        <InviteLink invitation={issued} onDone={() => change(false)} />
      ) : (
        <DialogContent title="Invite someone" description="You'll get a link to send them.">
          <InviteForm householdId={householdId} onIssued={setIssued} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function InviteForm({ householdId, onIssued }: { householdId: string; onIssued: (invitation: IssuedInvitation) => void }) {
  const { control, register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", role: "MEMBER" as const, accessEndsOn: "" },
  });
  const { errors, isSubmitting } = formState;
  const chosenRole = useWatch({ control, name: "role" });

  const submit = handleSubmit(async (values) => {
    const result = await inviteMember(householdId, values);
    if (result.ok) onIssued(result.data);
    else setError("root", { message: result.error });
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Field
        label="Their email"
        type="email"
        autoComplete="off"
        hint="They must log in with this address"
        error={errors.email?.message}
        {...register("email")}
      />
      <AccessFields chosenRole={chosenRole} role={register("role")} accessEndsOn={register("accessEndsOn")} errors={errors} />
      <Button type="submit" className="justify-self-start" disabled={isSubmitting}>
        {isSubmitting ? "Creating…" : "Create link"}
      </Button>
    </form>
  );
}
