"use client";

import type { FieldErrors, UseFormRegisterReturn } from "react-hook-form";
import { CheckboxField, Field, SelectField } from "@/components/ui/field";
import type { PetChoice, PetChoices } from "@/modules/pets/service";
import { PET_SCOPED_ROLES, type HouseholdRole } from "@/server/access/permissions";
import { GRANTABLE_ROLES, ROLE_INFO, type PetScopeChoice } from "../schema";

export type ScopeList = "petIds" | "groupIds";

/** Which pets a caregiver or viewer sees. Left out when there are no pets to choose from. */
export type ScopeProps = {
  choices: PetChoices;
  petScope: PetScopeChoice;
  register: UseFormRegisterReturn;
  chosen: Record<ScopeList, string[]>;
  toggle: (list: ScopeList, id: string) => void;
};

type Props = {
  chosenRole: HouseholdRole;
  role: UseFormRegisterReturn;
  accessEndsOn: UseFormRegisterReturn;
  errors: FieldErrors<{ role: string; accessEndsOn: string; petIds: string[] }>;
  scope?: ScopeProps | null;
};

/** Role, which pets, and last day of access, the same for inviting someone and for changing them later. */
export function AccessFields({ chosenRole, role: roleProps, accessEndsOn, errors, scope }: Props) {
  const canLimit = scope && PET_SCOPED_ROLES.includes(chosenRole) && scope.choices.pets.length + scope.choices.groups.length > 0;
  return (
    <>
      <SelectField label="Role" hint={ROLE_INFO[chosenRole].hint} error={errors.role?.message} {...roleProps}>
        {GRANTABLE_ROLES.map((role) => (
          <option key={role} value={role}>
            {ROLE_INFO[role].label}
          </option>
        ))}
      </SelectField>
      {canLimit && <PetScopeFields {...scope} error={errors.petIds?.message} />}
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

function PetScopeFields({ choices, petScope, register, chosen, toggle, error }: ScopeProps & { error?: string }) {
  const lists: { key: ScopeList; title: string; items: PetChoice[] }[] = [
    { key: "petIds", title: "Pets", items: choices.pets },
    { key: "groupIds", title: "Groups", items: choices.groups },
  ];
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-label-lg">Which pets they see</legend>
      <label className="flex cursor-pointer items-center gap-3 text-body-md pointer-coarse:min-h-11">
        <input type="radio" value="ALL" className="size-5 accent-primary" {...register} />
        All pets and groups, including new ones
      </label>
      <label className="flex cursor-pointer items-center gap-3 text-body-md pointer-coarse:min-h-11">
        <input type="radio" value="SELECTED" className="size-5 accent-primary" {...register} />
        Only the ones I choose
      </label>
      {petScope === "SELECTED" && (
        <div className="grid gap-3 rounded-md border p-3" role="group" aria-label="Chosen pets and groups">
          {lists
            .filter((list) => list.items.length > 0)
            .map((list) => (
              <div key={list.key} className="grid gap-1.5">
                <p className="text-label-md text-muted-foreground">{list.title}</p>
                {list.items.map((item) => (
                  <CheckboxField
                    key={item.id}
                    label={item.archived ? `${item.name} (archived)` : item.name}
                    checked={chosen[list.key].includes(item.id)}
                    onChange={() => toggle(list.key, item.id)}
                  />
                ))}
              </div>
            ))}
          {error && <p className="text-body-sm text-destructive" role="alert">{error}</p>}
        </div>
      )}
    </fieldset>
  );
}
