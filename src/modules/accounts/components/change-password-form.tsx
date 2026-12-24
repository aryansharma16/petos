"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { changePassword } from "../actions";
import { leaveTo } from "../client";
import { changePasswordSchema, MIN_PASSWORD } from "../schema";

export function ChangePasswordForm({ temporary }: { temporary: boolean }) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const { errors, isSubmitting, isSubmitSuccessful } = formState;

  const submit = handleSubmit(async (values) => {
    const result = await changePassword(values);
    if (!result.ok) setError("root", { message: result.error });
    else leaveTo("/login?changed");
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {temporary && <Notice tone="warning">You logged in with a temporary password. Choose your own to continue.</Notice>}
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Field
        label={temporary ? "Temporary password" : "Current password"}
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register("currentPassword")}
      />
      <Field
        label="New password"
        type="password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD} characters`}
        error={errors.newPassword?.message}
        {...register("newPassword")}
      />
      <Field
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <p className="text-body-sm text-muted-foreground">You&apos;ll be logged out everywhere and asked to log in again.</p>
      <Button type="submit" className="h-11" disabled={isSubmitting || isSubmitSuccessful}>
        {isSubmitting || isSubmitSuccessful ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
