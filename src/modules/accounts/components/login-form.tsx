"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { safePath } from "@/lib/safe-path";
import { callAuth, leaveTo } from "../client";
import { loginSchema } from "../schema";

export function LoginForm() {
  const params = useSearchParams();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting, isSubmitSuccessful } = formState;

  const submit = handleSubmit(async (values) => {
    const error = await callAuth("sign-in/email", values);
    if (error) setError("root", { message: error });
    else leaveTo(safePath(params.get("next")));
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {params.has("changed") && <Notice tone="success">Password changed. Log in with your new one.</Notice>}
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
      <Button type="submit" className="h-11" disabled={isSubmitting || isSubmitSuccessful}>
        {isSubmitting || isSubmitSuccessful ? "Logging in…" : "Log in"}
      </Button>
    </form>
  );
}
