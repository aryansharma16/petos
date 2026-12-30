/** Field descriptions for `RecordDialog`. Plain data, so a module's form layouts can live next to its schemas. */

type Base = {
  /** The key in the form's values. */
  name: string;
  label: string;
  hint?: string;
  placeholder?: string;
  /** Hides the field unless this returns true for the current values. */
  showIf?: (values: Record<string, unknown>) => boolean;
};

export type FieldSpec = Base &
  (
    | { kind: "text" | "date" | "time" | "number" | "textarea" | "checkbox" }
    /** Money as typed, such as "1,200.50"; turned into minor units on the server. */
    | { kind: "amount" }
    /** A number with decimals, such as a weight. */
    | { kind: "decimal" }
    | { kind: "select"; options: readonly { value: string; label: string }[] }
    /** Several choices; the value is an array of the ticked options' values. */
    | { kind: "checkboxes"; options: readonly { value: string; label: string }[] }
  );

/** `{ KEY: "Label" }` as dropdown options. */
export const optionsOf = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
