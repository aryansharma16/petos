import { z } from "zod";
import { objectIdSchema } from "@/lib/object-id";
import { amountText } from "@/modules/health/schema";
import { subjectSchema } from "@/modules/reminders/schema";

export const EXPENSE_CATEGORIES = {
  FOOD: "Food",
  VET: "Vet",
  MEDICATION: "Medication",
  GROOMING: "Grooming",
  SUPPLIES: "Supplies",
  INSURANCE: "Insurance",
  BOARDING: "Boarding and sitting",
  TRAINING: "Training",
  OTHER: "Other",
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

const keys = <T extends Record<string, string>>(record: T) => Object.keys(record) as [keyof T & string, ...(keyof T & string)[]];

export const expenseSchema = z.object({
  date: z.iso.date("Enter a full date"),
  category: z.enum(keys(EXPENSE_CATEGORIES)),
  amount: amountText.refine(Boolean, "Enter the amount"),
  description: z.string().trim().min(1, "Enter what it was for").max(120, "Use 120 characters or fewer"),
  subject: subjectSchema,
});
export const saveExpenseSchema = expenseSchema.extend({ id: objectIdSchema.optional() });
export type SaveExpenseInput = z.output<typeof saveExpenseSchema>;
export const expenseIdSchema = z.object({ id: objectIdSchema });

/** "YYYY-MM". */
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function previousMonth(month: string) {
  const [year, number] = month.split("-").map(Number);
  return number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, "0")}`;
}

export function nextMonth(month: string) {
  const [year, number] = month.split("-").map(Number);
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, "0")}`;
}

export function formatMonth(month: string) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01`));
}
