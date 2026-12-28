import { z } from "zod";

/** Plain data, so services and scripts can load it. Icons live in icons.ts, for the interface only. */

/** A free-text detail, such as coat colour. */
type TextField = { key: string; label: string; type: "text"; placeholder?: string; max?: number };
/** A detail with fixed answers. Keys are stored; labels are shown. */
type ChoiceField = { key: string; label: string; type: "choice"; options: Record<string, string> };

export type SpeciesField = TextField | ChoiceField;

export type Species = {
  key: string;
  label: string;
  /** Used for filters, such as "Dogs (2)". */
  plural: string;
  /** Shown as the breed field's label, because "breed" means little for fish or reptiles. */
  breedLabel: string;
  breedPlaceholder: string;
  /** Extra details kept in the flexible `attributes` field of pets and groups. */
  fields: readonly SpeciesField[];
};

const TEXT_MAX = 80;

/**
 * The schema for one species' attributes. Empty answers are left out, and details that belong to
 * another species are dropped, so switching species in a form never stores stale data.
 */
export function attributesSchema(species: Species) {
  const shape: Record<string, z.ZodType<string | undefined>> = {};
  for (const field of species.fields) {
    const filled =
      field.type === "text"
        ? z.string().trim().max(field.max ?? TEXT_MAX, `Use ${field.max ?? TEXT_MAX} characters or fewer`)
        : z.enum(Object.keys(field.options) as [string, ...string[]], "Choose one of the options");
    shape[field.key] = z
      .union([z.literal(""), filled])
      .optional()
      .transform((value) => (value ? value : undefined));
  }
  return z
    .object(shape)
    .transform((values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Record<string, string>);
}

/** Answers shown as text, in the order the species lists them. */
export function describeAttributes(species: Species, attributes: Record<string, string> | undefined) {
  return species.fields.flatMap((field) => {
    const value = attributes?.[field.key];
    if (!value) return [];
    const shown = field.type === "choice" ? (field.options[value] ?? value) : value;
    return [{ key: field.key, label: field.label, value: shown }];
  });
}
