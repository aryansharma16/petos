"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { CheckboxField, Field, SelectField, TextareaField } from "@/components/ui/field";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import type { ActionResult } from "@/server/action";
import type { FieldSpec } from "./fields";

export type { FieldSpec } from "./fields";

type Props = {
  trigger: ReactNode;
  title: string;
  description?: string;
  /** Checks the form in the browser; the server checks again with its own schema. */
  schema: z.ZodType<FieldValues, FieldValues>;
  fields: FieldSpec[];
  defaults: Record<string, unknown>;
  submitLabel: string;
  onSubmit: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>;
  /** Runs after a successful save, before the page refreshes. */
  onSaved?: (data: unknown) => void;
};

/** A small add or edit form in a dialog: a bottom sheet on phones. Closes and refreshes the page when saved. */
export function RecordDialog({ trigger, title, description, ...form }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description}>
        {/* Mounted only while open, so every opening starts from the defaults. */}
        <RecordForm {...form} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RecordForm({
  schema,
  fields,
  defaults,
  submitLabel,
  onSubmit,
  onSaved,
  onClose,
}: Omit<Props, "trigger" | "title" | "description"> & { onClose: () => void }) {
  const router = useRouter();
  const { control, register, handleSubmit, setError, formState } = useForm<FieldValues>({
    resolver: zodResolver(schema) as Resolver<FieldValues>,
    defaultValues: defaults,
  });
  const { errors, isSubmitting } = formState;
  const values = useWatch({ control });

  const submit = handleSubmit(async (input) => {
    const result = await onSubmit(input);
    if (!result.ok) return setError("root", { message: result.error });
    onSaved?.(result.data);
    onClose();
    router.refresh();
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      {fields
        .filter((spec) => !spec.showIf || spec.showIf(values))
        .map((spec) => {
          const error = errors[spec.name]?.message as string | undefined;
          const common = { label: spec.label, hint: spec.hint, error };
          switch (spec.kind) {
            case "select":
              return (
                <SelectField key={spec.name} {...common} {...register(spec.name)}>
                  {spec.options.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </SelectField>
              );
            case "textarea":
              return <TextareaField key={spec.name} {...common} placeholder={spec.placeholder} {...register(spec.name)} />;
            case "checkboxes":
              return (
                <fieldset key={spec.name} className="grid gap-1">
                  <legend className="mb-1.5 text-label-lg">{spec.label}</legend>
                  {spec.hint && <p className="text-body-sm text-muted-foreground">{spec.hint}</p>}
                  {spec.options.length === 0 && <p className="text-body-sm text-muted-foreground">Nothing to choose yet.</p>}
                  {spec.options.map((option) => (
                    <CheckboxField key={option.value} label={option.label} value={option.value} {...register(spec.name)} />
                  ))}
                  {error && <p className="text-body-sm text-destructive">{error}</p>}
                </fieldset>
              );
            case "checkbox":
              return <CheckboxField key={spec.name} label={spec.label} hint={spec.hint} {...register(spec.name)} />;
            default:
              return (
                <Field
                  key={spec.name}
                  {...common}
                  type={spec.kind === "amount" || spec.kind === "decimal" ? "text" : spec.kind}
                  inputMode={spec.kind === "amount" || spec.kind === "decimal" ? "decimal" : undefined}
                  placeholder={spec.placeholder}
                  autoComplete="off"
                  {...register(spec.name)}
                />
              );
          }
        })}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : submitLabel}
        </Button>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
      </div>
    </form>
  );
}
