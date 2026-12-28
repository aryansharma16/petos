"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { householdPath } from "@/components/layout/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, SelectField, TextareaField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { SPECIES, SPECIES_KEYS } from "@/species/registry";
import { createGroup, updateGroup } from "../actions";
import { groupSchema, type GroupInput } from "../schema";
import type { GroupDetail } from "../service";
import { Section } from "./pet-form";
import { SpeciesFields } from "./species-fields";

type Props = { householdId: string } & (
  | { group: GroupDetail; requestId?: undefined }
  | { group?: undefined; requestId: string }
);

const blank: GroupInput = { name: "", species: "fish", variety: "", count: 1, notes: "", attributes: {} };

function valuesOf({ name, species, variety, count, notes, attributes }: GroupDetail): GroupInput {
  return { name, species: species as GroupInput["species"], variety, count, notes, attributes };
}

/** Adds a group, such as a school of fish, or edits one when `group` is given. */
export function GroupForm({ householdId, group, requestId }: Props) {
  const router = useRouter();
  const { control, register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(groupSchema),
    defaultValues: group ? valuesOf(group) : blank,
  });
  const { errors, isSubmitting, isDirty } = formState;
  const species = SPECIES[useWatch({ control, name: "species" })] ?? SPECIES.other;
  const attributeErrors = errors.attributes as Record<string, { message?: string }> | undefined;

  const submit = handleSubmit(async (values) => {
    const result = group
      ? await updateGroup(householdId, { ...values, groupId: group.id })
      : await createGroup(householdId, { ...values, requestId });
    if (!result.ok) return setError("root", { message: result.error });
    const id = group ? group.id : (result.data as { id: string }).id;
    router.push(householdPath(householdId, `groups/${id}`));
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid w-full max-w-3xl gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Section title="Basics">
        <Field label="Group name" placeholder="e.g. Tetra Reef" autoComplete="off" error={errors.name?.message} {...register("name")} />
        <SelectField label="Species" error={errors.species?.message} {...register("species")}>
          {SPECIES_KEYS.map((key) => (
            <option key={key} value={key}>{SPECIES[key].label}</option>
          ))}
        </SelectField>
        <Field
          label={species.breedLabel}
          placeholder={species.breedPlaceholder}
          autoComplete="off"
          error={errors.variety?.message}
          {...register("variety")}
        />
        <Field
          label="How many"
          type="number"
          inputMode="numeric"
          min={1}
          error={errors.count?.message}
          {...register("count", { valueAsNumber: true })}
        />
      </Section>

      {species.fields.length > 0 && (
        <Section title={`${species.label} details`}>
          <SpeciesFields species={species} field={(key) => register(`attributes.${key}`)} errors={attributeErrors} />
        </Section>
      )}

      <Card className="grid gap-4 p-5">
        <TextareaField label="Notes" placeholder="Tank or enclosure, care routine, anything worth knowing" error={errors.notes?.message} {...register("notes")} />
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting || (group && !isDirty)}>
          {isSubmitting ? "Saving…" : group ? "Save changes" : "Add group"}
        </Button>
        <Button asChild variant="outline">
          <Link href={householdPath(householdId, group ? `groups/${group.id}` : "groups")}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
