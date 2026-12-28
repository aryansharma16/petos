"use client";

import type { FieldErrors, UseFormRegisterReturn } from "react-hook-form";
import { Field, SelectField } from "@/components/ui/field";
import type { HouseholdRole } from "@/server/access/permissions";
import { GRANTABLE_ROLES, ROLE_INFO } from "../schema";

type Props = {
  chosenRole: HouseholdRole;
  role: UseFormRegisterReturn;
  accessEndsOn: UseFormRegisterReturn;
  errors: FieldErrors<{ role: string; accessEndsOn: string }>;
};

/** Role and last day of access, the same for inviting someone and for changing them later. */
export function AccessFields({ chosenRole, role: roleProps, accessEndsOn, errors }: Props) {
  return (
    <>
      <SelectField label="Role" hint={ROLE_INFO[chosenRole].hint} error={errors.role?.message} {...roleProps}>
        {GRANTABLE_ROLES.map((role) => (
          <option key={role} value={role}>
            {ROLE_INFO[role].label}
          </option>
        ))}
      </SelectField>
      <Field
        label="Last day of access (optional)"
        type="date"
        hint="Leave empty if it shouldn't end"
        error={errors.accessEndsOn?.message}
        {...accessEndsOn}
      />
    </>
  );
}
