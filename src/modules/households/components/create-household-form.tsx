"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, SelectField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { leaveTo } from "@/modules/accounts/client";
import { createHousehold } from "../actions";
import { CURRENCIES, householdSchema, type Currency } from "../schema";

/** The browser knows the timezone, so it isn't asked for here. It can be changed in settings. */
const formSchema = householdSchema.omit({ timezone: true });

export function CreateHouseholdForm({ requestId }: { requestId: string }) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", type: "INDIVIDUAL" as const, currency: "INR" as Currency },
  });
  const { errors, isSubmitting, isSubmitSuccessful } = formState;

  const submit = handleSubmit(async (values) => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const result = await createHousehold({ ...values, timezone: timeZone, requestId });
    if (!result.ok) setError("root", { message: result.error });
    else leaveTo(`/h/${result.data.id}/overview`);
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Field label="Household name" placeholder="The Millers" error={errors.name?.message} {...register("name")} />
      <SelectField label="Who is it for?" {...register("type")}>
        <option value="INDIVIDUAL">Just me</option>
        <option value="FAMILY">My family</option>
      </SelectField>
      <SelectField label="Currency" hint="Used for pet expenses" {...register("currency")}>
        <CurrencyOptions />
      </SelectField>
      <Button type="submit" className="h-11" disabled={isSubmitting || isSubmitSuccessful}>
        {isSubmitting || isSubmitSuccessful ? "Creating…" : "Create household"}
      </Button>
    </form>
  );
}

export function CurrencyOptions() {
  return Object.entries(CURRENCIES).map(([code, name]) => (
    <option key={code} value={code}>
      {name} ({code})
    </option>
  ));
}
