import { z } from "zod";
import { emailSchema } from "@/modules/accounts/schema";
import { objectIdSchema } from "@/lib/object-id";
import { FLAG_KEYS, MODULE_KEYS, MODULE_STATES, REGISTRATION_MODES, type RegistrationMode } from "@/server/access/modules";
import { APP_ROLES, EDITABLE_APP_ROLES, EDITABLE_HOUSEHOLD_ROLES } from "@/server/access/permissions";
import { hexColor } from "@/theme/appearance";

const MAX_TARGETS = 200;

/** Emails or ids typed one per line, or separated by commas or spaces. */
const list = (item: z.ZodType<string, string>, what: string) =>
  z
    .string()
    .max(20_000)
    .transform((text) => [...new Set(text.split(/[\s,;]+/).filter(Boolean))])
    .pipe(z.array(item).max(MAX_TARGETS, `Use ${MAX_TARGETS} ${what} or fewer`));

export const emailList = list(emailSchema, "emails");
export const householdIdList = list(
  z.string().regex(/^[0-9a-f]{24}$/i, "Household ids are 24 letters and digits, as shown on the Households page"),
  "households",
);

const audience = z.object({
  appRoles: z.array(z.enum(APP_ROLES)).max(APP_ROLES.length),
  emails: emailList,
  householdIds: householdIdList,
});

export const saveModuleSchema = z.object({
  key: z.enum(MODULE_KEYS),
  state: z.enum(MODULE_STATES),
  beta: audience,
});

export const saveFlagSchema = z.object({
  key: z.enum(FLAG_KEYS),
  defaultOn: z.boolean(),
  allow: audience,
  block: z.object({ emails: emailList, householdIds: householdIdList }),
});

export const savePermissionsSchema = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal("app"), role: z.enum(EDITABLE_APP_ROLES), permissions: z.array(z.string().max(60)).max(50) }),
  z.object({
    scope: z.literal("household"),
    role: z.enum(EDITABLE_HOUSEHOLD_ROLES as [string, ...string[]]),
    permissions: z.array(z.string().max(60)).max(50),
  }),
]);

export const userStatusSchema = z.object({ userId: objectIdSchema, status: z.enum(["ACTIVE", "SUSPENDED"]) });
export const appRoleSchema = z.object({ userId: objectIdSchema, appRole: z.enum(APP_ROLES) });
export const developerSchema = z.object({ email: emailSchema });
export const householdStatusSchema = z.object({ householdId: objectIdSchema, status: z.enum(["ACTIVE", "SUSPENDED"]) });

export const themeSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(40, "Use 40 characters or fewer"),
  seeds: z.object({ primary: hexColor, secondary: hexColor, tertiary: hexColor }),
});
export const themeIdSchema = z.object({ themeId: objectIdSchema });

export const settingsSchema = z.object({
  registration: z.enum(Object.keys(REGISTRATION_MODES) as [RegistrationMode, ...RegistrationMode[]]),
});

export const PAGE_SIZE = 50;
