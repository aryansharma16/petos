"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { householdPath } from "@/components/layout/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckboxField, Field, SelectField, TextareaField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { SPECIES, SPECIES_KEYS } from "@/species/registry";
import { createPet, updatePet } from "../actions";
import { NEUTERED, petSchema, SEXES, type PetInput } from "../schema";
import type { PetDetail } from "../service";
import { SpeciesFields } from "./species-fields";

type Props = { householdId: string; today: string } & (
  | { pet: PetDetail; requestId?: undefined }
  | { pet?: undefined; requestId: string }
);

const blank: PetInput = {
  name: "", species: "dog", breed: "", sex: "UNKNOWN", neutered: "UNKNOWN",
  birthDate: "", birthDateApproximate: false, microchip: "", acquiredOn: "", acquiredFrom: "", notes: "", attributes: {},
};

function valuesOf(pet: PetDetail): PetInput {
  const { name, species, breed, sex, neutered, birthDate, birthDateApproximate, microchip, acquiredOn, acquiredFrom, notes, attributes } = pet;
  return {
    name, species: species as PetInput["species"], breed, sex, neutered,
    birthDate: birthDate ?? "", birthDateApproximate, microchip,
    acquiredOn: acquiredOn ?? "", acquiredFrom, notes, attributes,
  };
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="grid gap-4 p-5">
      <h2 className="text-title-lg">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </Card>
  );
}

/** Adds a pet, or edits one when `pet` is given. */
export function PetForm({ householdId, today, pet, requestId }: Props) {
  const router = useRouter();
  const { control, register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(petSchema),
    defaultValues: pet ? valuesOf(pet) : blank,
  });
  const { errors, isSubmitting, isDirty } = formState;
  const [speciesKey, birthDate] = useWatch({ control, name: ["species", "birthDate"] });
  const species = SPECIES[speciesKey] ?? SPECIES.other;
  const attributeErrors = errors.attributes as Record<string, { message?: string }> | undefined;

  const submit = handleSubmit(async (values) => {
    const result = pet
      ? await updatePet(householdId, { ...values, petId: pet.id })
      : await createPet(householdId, { ...values, requestId });
    if (!result.ok) return setError("root", { message: result.error });
    const id = pet ? pet.id : (result.data as { id: string }).id;
    router.push(householdPath(householdId, `pets/${id}`));
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="grid w-full max-w-3xl gap-4">
      {errors.root && <Notice tone="error">{errors.root.message}</Notice>}
      <Section title="Basics">
        <Field label="Name" placeholder="e.g. Oliver" autoComplete="off" error={errors.name?.message} {...register("name")} />
        <SelectField label="Species" error={errors.species?.message} {...register("species")}>
          {SPECIES_KEYS.map((key) => (
            <option key={key} value={key}>{SPECIES[key].label}</option>
          ))}
        </SelectField>
        <Field
          label={species.breedLabel}
          placeholder={species.breedPlaceholder}
          autoComplete="off"
          error={errors.breed?.message}
          {...register("breed")}
        />
        <SelectField label="Sex" {...register("sex")}>
          {Object.entries(SEXES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </SelectField>
        <SelectField label="Neutered or spayed" {...register("neutered")}>
          {Object.entries(NEUTERED).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </SelectField>
      </Section>

      <Section title="Age">
        <Field label="Birthday" type="date" max={today} hint="Leave empty if you don't know" error={errors.birthDate?.message} {...register("birthDate")} />
        <CheckboxField
          label="This date is a guess"
          hint="Ages are then shown as “about”"
          disabled={!birthDate}
          className="md:self-center"
          {...register("birthDateApproximate")}
        />
      </Section>

      {species.fields.length > 0 && (
        <Section title={`${species.label} details`}>
          <SpeciesFields species={species} field={(key) => register(`attributes.${key}`)} errors={attributeErrors} />
        </Section>
      )}

      <Section title="Where they came from">
        <Field label="Date you got them" type="date" max={today} error={errors.acquiredOn?.message} {...register("acquiredOn")} />
        <Field label="Where from" placeholder="e.g. A rescue, a breeder, a friend" error={errors.acquiredFrom?.message} {...register("acquiredFrom")} />
        <Field label="Microchip number" autoComplete="off" error={errors.microchip?.message} {...register("microchip")} />
      </Section>

      <Card className="grid gap-4 p-5">
        <TextareaField
          label="Notes"
          placeholder="Personality, likes and dislikes, things a sitter should know"
          error={errors.notes?.message}
          {...register("notes")}
        />
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting || (pet && !isDirty)}>
          {isSubmitting ? "Saving…" : pet ? "Save changes" : "Add pet"}
        </Button>
        <Button asChild variant="outline">
          <Link href={householdPath(householdId, pet ? `pets/${pet.id}` : "pets")}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
