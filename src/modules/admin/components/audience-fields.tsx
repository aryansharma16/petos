"use client";

import { useId } from "react";
import { APP_ROLE_INFO, APP_ROLES, type AppRole } from "@/server/access/permissions";

export type AudienceDraft = { appRoles: AppRole[]; emails: string; householdIds: string };

const areaClass =
  "min-h-20 w-full rounded-md border border-outline bg-card px-3 py-2 font-mono text-base md:text-mono-sm";

/** Who something is for: roles, people by email, and households by id. */
export function AudienceFields({
  value,
  onChange,
  roles = true,
}: {
  value: AudienceDraft;
  onChange: (value: AudienceDraft) => void;
  roles?: boolean;
}) {
  const id = useId();
  const toggle = (role: AppRole, on: boolean) =>
    onChange({ ...value, appRoles: on ? [...value.appRoles, role] : value.appRoles.filter((r) => r !== role) });

  return (
    <div className="grid gap-3">
      {roles && (
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-label-lg">Roles</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {APP_ROLES.map((role) => (
              <label key={role} className="flex min-h-9 cursor-pointer items-center gap-2 text-body-md pointer-coarse:min-h-11">
                <input
                  type="checkbox"
                  checked={value.appRoles.includes(role)}
                  onChange={(event) => toggle(role, event.target.checked)}
                  className="size-4.5 accent-primary"
                />
                {APP_ROLE_INFO[role].label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-emails`} className="text-label-lg">People (emails)</label>
        <textarea
          id={`${id}-emails`}
          value={value.emails}
          onChange={(event) => onChange({ ...value, emails: event.target.value })}
          placeholder="one@example.com"
          className={areaClass}
        />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-households`} className="text-label-lg">Households (ids)</label>
        <textarea
          id={`${id}-households`}
          value={value.householdIds}
          onChange={(event) => onChange({ ...value, householdIds: event.target.value })}
          placeholder="Copy ids from the Households page"
          className={areaClass}
        />
      </div>
    </div>
  );
}

export function draftOf(audience: { appRoles?: AppRole[]; emails: string[]; households: { id: string; name: string }[] }): AudienceDraft {
  return {
    appRoles: audience.appRoles ?? [],
    emails: audience.emails.join("\n"),
    householdIds: audience.households.map((household) => household.id).join("\n"),
  };
}

/** Shows which households the saved ids point to. */
export function HouseholdNames({ households }: { households: { id: string; name: string }[] }) {
  if (households.length === 0) return null;
  return (
    <p className="text-body-sm text-muted-foreground">
      Households: {households.map((household) => household.name).join(", ")}
    </p>
  );
}
