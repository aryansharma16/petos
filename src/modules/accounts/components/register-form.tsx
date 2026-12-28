"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { safePath } from "@/lib/safe-path";
import { callAuth, leaveTo } from "../client";
import { MIN_PASSWORD, registerSchema } from "../schema";

export function RegisterForm() {
  const params = useSearchParams();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const { errors, isSubmitting, isSubmitSuccessful } = formState;

  const submit = handleSubmit(async (values) => {
    const error = await callAuth("sign-up/email", values);
    if (error) setError("root", { message: error });
    else {
      // An invitation is the only page that is any use to a brand-new account.
      const next = safePath(params.get("next"));
      leaveTo(next.startsWith("/invite/") ? next : "/");
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Field label="Name" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <Field
        label="Password"
        type="password"
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD} characters`}
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" className="h-11" disabled={isSubmitting || isSubmitSuccessful}>
        {isSubmitting || isSubmitSuccessful ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
