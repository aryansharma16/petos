"use client";

import type { UseFormRegisterReturn } from "react-hook-form";
import { Field, SelectField } from "@/components/ui/field";
import type { Species } from "@/species/registry";

type Props = {
  species: Species;
  field: (key: string) => UseFormRegisterReturn;
  errors?: Record<string, { message?: string } | undefined>;
};

/** The chosen species' own questions, from the registry. All of them are optional. */
export function SpeciesFields({ species, field, errors }: Props) {
  if (species.fields.length === 0) return null;
  return (
    <>
      {species.fields.map((question) =>
        question.type === "text" ? (
          <Field
            key={`${species.key}.${question.key}`}
            label={question.label}
            placeholder={question.placeholder}
            error={errors?.[question.key]?.message}
            {...field(question.key)}
          />
        ) : (
          <SelectField
            key={`${species.key}.${question.key}`}
            label={question.label}
            error={errors?.[question.key]?.message}
            {...field(question.key)}
          >
            <option value="">Not set</option>
            {Object.entries(question.options).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </SelectField>
        ),
      )}
    </>
  );
}
