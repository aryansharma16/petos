"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { requestPasswordReset } from "../actions";
import { forgotPasswordSchema } from "../schema";

export function ForgotPasswordForm() {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { errors, isSubmitting, isSubmitSuccessful } = formState;

  const submit = handleSubmit(async (values) => {
    const result = await requestPasswordReset(values);
    if (!result.ok) setError("root", { message: result.error });
  });

  if (isSubmitSuccessful) {
    return (
      <Notice tone="success">
        If that email has an account, the administrator now has your request. They will contact you and
        give you a temporary password.
      </Notice>
    );
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Button type="submit" className="h-11" disabled={isSubmitting}>
        {isSubmitting ? "Sending…" : "Send request"}
      </Button>
    </form>
  );
}
