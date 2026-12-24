"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { updateProfile } from "../actions";
import { profileSchema } from "../schema";

export function ProfileForm({ name }: { name: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name },
  });
  const { errors, isDirty, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    const result = await updateProfile(values);
    if (!result.ok) return setError("root", { message: result.error });
    reset(values);
    setSaved(true);
    router.refresh();
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      {saved && !isDirty && <Notice tone="success">Name saved.</Notice>}
      <Field label="Name" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <Button type="submit" className="justify-self-start" disabled={!isDirty || isSubmitting}>
        {isSubmitting ? "Saving…" : "Save name"}
      </Button>
    </form>
  );
}
