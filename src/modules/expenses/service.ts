import "server-only";
import type { ClientSession } from "mongoose";
import { dateIn } from "@/lib/dates";
import { toMinor } from "@/lib/money";
import { VetVisitModel, type VetVisit } from "@/modules/health/models";
import { listGroups, listPets, requireGroup, requirePet } from "@/modules/pets/service";
import { parseSubject } from "@/modules/reminders/schema";
import { hasPermission, moduleAccessIn, type HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { ExpenseModel, type Expense } from "./models";
import { previousMonth, type ExpenseCategory, type SaveExpenseInput } from "./schema";

const GONE = "This expense was deleted, or you can no longer see it.";

/**
 * Costs are for people who manage expenses and see every pet, because one person's costs would
 * otherwise reveal pets they weren't given.
 */
export function canSeeExpenses(context: HouseholdContext) {
  return hasPermission(context, "expenses.manage") && context.petScope.all;
}

function requireAccess(context: HouseholdContext) {
  if (!canSeeExpenses(context)) throw new ActionError("You don't have permission to do that.");
}

export type ExpenseRow = {
  id: string;
  /** Vet visits with a cost are counted too; they are changed on the Healthcare page. */
  source: "expense" | "visit";
  date: string;
  category: ExpenseCategory;
  description: string;
  subject: string;
  subjectName: string | null;
  amountMinor: number;
  currency: string;
};

export type Totals = { currency: string; minor: number }[];

function totalsOf(rows: Pick<ExpenseRow, "currency" | "amountMinor">[]): Totals {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.currency, (totals.get(row.currency) ?? 0) + row.amountMinor);
  return [...totals].map(([currency, minor]) => ({ currency, minor }));
}

const monthRange = (month: string) => ({ $gte: `${month}-01`, $lte: `${month}-31` });

async function rowsFor(context: HouseholdContext, months: string[], names: Map<string, string>, petIds: string[]) {
  const householdId = context.household.id;
  const dates = { $or: months.map((month) => ({ date: monthRange(month) })) };
  const healthOpen = moduleAccessIn(context, "health") === "open";
  const [expenses, visits] = await Promise.all([
    ExpenseModel.find({ householdId, ...dates }).lean<Expense[]>(),
    healthOpen
      ? VetVisitModel.find({ householdId, petId: { $in: petIds }, costMinor: { $ne: null }, ...dates }).lean<VetVisit[]>()
      : [],
  ]);
  const subjectOf = (doc: { petId?: unknown; groupId?: unknown }) => (doc.petId ? `pet:${doc.petId}` : doc.groupId ? `group:${doc.groupId}` : "");
  const rows: ExpenseRow[] = [
    ...expenses.map((expense) => ({
      id: String(expense._id), source: "expense" as const, date: expense.date, category: expense.category,
      description: expense.description, subject: subjectOf(expense), subjectName: names.get(subjectOf(expense)) ?? null,
      amountMinor: expense.amountMinor, currency: expense.currency,
    })),
    ...visits.map((visit) => ({
      id: String(visit._id), source: "visit" as const, date: visit.date, category: "VET" as const,
      description: visit.reason, subject: subjectOf(visit), subjectName: names.get(subjectOf(visit)) ?? null,
      amountMinor: visit.costMinor!, currency: visit.currency,
    })),
  ];
  return rows.sort((a, b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description));
}

/** One month's spending and the month before, for the Expenses page and the overview. */
export async function loadExpenses(context: HouseholdContext, month?: string) {
  requireAccess(context);
  const current = month ?? dateIn(new Date(), context.household.timezone).slice(0, 7);
  const before = previousMonth(current);
  const groupsOpen = moduleAccessIn(context, "groups") === "open";
  const [pets, groups] = await Promise.all([listPets(context), groupsOpen ? listGroups(context) : []]);
  const names = new Map([
    ...pets.map((pet) => [`pet:${pet.id}`, pet.name] as const),
    ...groups.map((group) => [`group:${group.id}`, group.name] as const),
  ]);
  const all = await rowsFor(context, [current, before], names, pets.map((pet) => pet.id));
  const rows = all.filter((row) => row.date.startsWith(current));
  const byCategory = new Map<ExpenseCategory, ExpenseRow[]>();
  for (const row of rows) byCategory.set(row.category, [...(byCategory.get(row.category) ?? []), row]);

  return {
    month: current,
    rows,
    total: totalsOf(rows),
    previousTotal: totalsOf(all.filter((row) => row.date.startsWith(before))),
    categories: [...byCategory].map(([category, items]) => ({ category, totals: totalsOf(items) })),
    subjects: [
      ...pets.filter((pet) => pet.status === "ACTIVE").map((pet) => ({ value: `pet:${pet.id}`, label: pet.name })),
      ...groups.filter((group) => group.status === "ACTIVE").map((group) => ({ value: `group:${group.id}`, label: `${group.name} (group)` })),
    ],
  };
}

export type ExpenseData = Awaited<ReturnType<typeof loadExpenses>>;

/** The change from last month, in percent, when both months use only the household's currency. */
export function changeFromLastMonth(data: Pick<ExpenseData, "total" | "previousTotal">, currency: string) {
  const now = data.total.find((total) => total.currency === currency)?.minor ?? 0;
  const before = data.previousTotal.find((total) => total.currency === currency)?.minor ?? 0;
  if (!before || data.total.length > 1 || data.previousTotal.length > 1) return null;
  return Math.round(((now - before) / before) * 100);
}

export async function saveExpense(context: HouseholdContext, input: SaveExpenseInput) {
  requireAccess(context);
  const { user, household } = context;
  const { petId, groupId } = parseSubject(input.subject);
  if (petId) await requirePet(context, petId);
  if (groupId) await requireGroup(context, groupId);
  if (input.date > dateIn(new Date(), household.timezone)) throw new ActionError("The date can't be in the future.");
  const amountMinor = toMinor(input.amount, household.currency);
  if (amountMinor === null) throw new ActionError(`Enter the amount in ${household.currency}, like 1200 or 1200.50.`);
  const fields = { date: input.date, category: input.category, amountMinor, currency: household.currency, description: input.description, petId, groupId };
  return inTransaction(async (session) => {
    if (input.id) {
      const { matchedCount } = await ExpenseModel.updateOne({ householdId: household.id, _id: input.id }, { $set: fields }, { session });
      if (!matchedCount) throw new ActionError(GONE);
      await audit("expense.updated", user.id, input.id, { householdId: household.id, session });
      return { id: input.id };
    }
    const [expense] = await ExpenseModel.create([{ ...fields, householdId: household.id, createdBy: user.id }], { session });
    await audit("expense.created", user.id, expense._id, { householdId: household.id, session });
    return { id: String(expense._id) };
  });
}

export async function deleteExpense(context: HouseholdContext, id: string) {
  requireAccess(context);
  const { user, household } = context;
  await inTransaction(async (session) => {
    const { deletedCount } = await ExpenseModel.deleteOne({ householdId: household.id, _id: id }, { session });
    if (!deletedCount) throw new ActionError(GONE);
    await audit("expense.deleted", user.id, id, { householdId: household.id, session });
  });
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await ExpenseModel.deleteMany({ householdId }, { session });
}
