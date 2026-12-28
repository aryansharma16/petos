"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { updateHousehold } from "../actions";
import { householdSchema } from "../schema";
import { CurrencyOptions } from "./create-household-form";

type Details = z.input<typeof householdSchema>;

export function HouseholdForm({ householdId, details, timezones }: { householdId: string; details: Details; timezones: string[] }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(householdSchema),
    defaultValues: details,
  });
  const { errors, isDirty, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    const result = await updateHousehold(householdId, values);
    if (!result.ok) return setError("root", { message: result.error });
    reset(values);
    setSaved(true);
    router.refresh();
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      {saved && !isDirty && <Notice tone="success">Settings saved.</Notice>}
      <Field label="Household name" error={errors.name?.message} {...register("name")} />
      <SelectField label="Who is it for?" {...register("type")}>
        <option value="INDIVIDUAL">One person</option>
        <option value="FAMILY">A family</option>
      </SelectField>
      <SelectField label="Timezone" error={errors.timezone?.message} {...register("timezone")}>
        {timezones.map((zone) => (
          <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>
        ))}
      </SelectField>
      <SelectField label="Currency" {...register("currency")}>
        <CurrencyOptions />
      </SelectField>
      <Button type="submit" className="justify-self-start" disabled={!isDirty || isSubmitting}>
        {isSubmitting ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
