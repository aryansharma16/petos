import { z } from "zod";
import { emailSchema } from "@/modules/accounts/schema";
import { objectIdSchema } from "@/lib/object-id";
import { HOUSEHOLD_ROLES, type HouseholdRole } from "@/server/access/permissions";

export const HOUSEHOLD_TYPES = ["INDIVIDUAL", "FAMILY"] as const;
export type HouseholdType = (typeof HOUSEHOLD_TYPES)[number];

export const CURRENCIES = {
  INR: "Indian rupee", USD: "US dollar", EUR: "Euro", GBP: "British pound", AED: "UAE dirham",
  AUD: "Australian dollar", CAD: "Canadian dollar", CHF: "Swiss franc", JPY: "Japanese yen",
  NZD: "New Zealand dollar", SGD: "Singapore dollar", ZAR: "South African rand",
} as const;
export type Currency = keyof typeof CURRENCIES;
const currencyCodes = Object.keys(CURRENCIES) as [Currency, ...Currency[]];

export const ROLE_INFO: Record<HouseholdRole, { label: string; hint: string }> = {
  OWNER: { label: "Owner", hint: "Full control, including handing over the household" },
  FAMILY_ADMIN: { label: "Family admin", hint: "Everything except handing over the household" },
  MEMBER: { label: "Member", hint: "Cares for pets and edits their records" },
  CAREGIVER: { label: "Caregiver", hint: "Logs daily care, for example a pet sitter" },
  VIEWER: { label: "Viewer", hint: "Can look, but not change anything" },
};

/** Ownership is only ever handed over, never given with an invitation. */
export const GRANTABLE_ROLES = HOUSEHOLD_ROLES.filter((role) => role !== "OWNER");
const grantableRole = z.enum(HOUSEHOLD_ROLES).exclude(["OWNER"]);

function isTimezone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const householdSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60, "Use 60 characters or fewer"),
  type: z.enum(HOUSEHOLD_TYPES),
  timezone: z.string().max(64).refine(isTimezone, "Choose a timezone from the list"),
  currency: z.enum(currencyCodes),
});
export const createHouseholdSchema = householdSchema.extend({ requestId: z.uuid() });

const access = {
  role: grantableRole,
  /** The last day of access. Empty means it doesn't end. */
  accessEndsOn: z.iso.date("Enter a full date").or(z.literal("")),
};
export const inviteSchema = z.object({ email: emailSchema, ...access });
export const memberAccessSchema = z.object(access);
export const updateMemberSchema = memberAccessSchema.extend({ memberId: objectIdSchema });
export const memberIdSchema = z.object({ memberId: objectIdSchema });
export const invitationIdSchema = z.object({ invitationId: objectIdSchema });
export const tokenSchema = z.object({ token: z.string().max(100) });
export const deleteHouseholdSchema = z.object({ confirmName: z.string().max(100) });
