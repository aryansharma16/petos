import { addDays } from "@/lib/dates";

export const PAPER_KINDS = { INSURANCE: "Insurance", TRAVEL: "Travel paper" } as const;
export type PaperKind = keyof typeof PAPER_KINDS;

export const TRAVEL_TYPES = {
  PASSPORT: "Pet passport",
  HEALTH_CERTIFICATE: "Health certificate",
  RABIES_TITER: "Rabies antibody test",
  IMPORT_PERMIT: "Import permit",
  MICROCHIP: "Microchip certificate",
  OTHER: "Other",
} as const;
export type TravelType = keyof typeof TRAVEL_TYPES;

export const PREMIUM_EVERY = { MONTH: "a month", QUARTER: "a quarter", YEAR: "a year" } as const;
export type PremiumEvery = keyof typeof PREMIUM_EVERY;

export type PaperStatus = "EXPIRED" | "EXPIRING" | "VALID" | "NO_END";
/** Papers ending within this many days are "Expiring soon". */
export const EXPIRING_DAYS = 30;

export function paperStatus(endsOn: string | null, today: string): PaperStatus {
  if (!endsOn) return "NO_END";
  if (endsOn < today) return "EXPIRED";
  return endsOn <= addDays(today, EXPIRING_DAYS) ? "EXPIRING" : "VALID";
}

export const STATUS_LABELS: Record<PaperStatus, string> = {
  EXPIRED: "Expired",
  EXPIRING: "Expiring soon",
  VALID: "Valid",
  NO_END: "No end date",
};
