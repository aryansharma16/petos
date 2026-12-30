"use server";

import { householdAction } from "@/server/action";
import { expenseIdSchema, saveExpenseSchema } from "./schema";
import * as expenses from "./service";

export const saveExpense = householdAction({
  module: "expenses",
  schema: saveExpenseSchema,
  permission: "expenses.manage",
  limit: { name: "save-expense", max: 300, windowSeconds: 60 * 60 },
  handler: (context, input) => expenses.saveExpense(context, input),
});

export const deleteExpense = householdAction({
  module: "expenses",
  schema: expenseIdSchema,
  permission: "expenses.manage",
  handler: (context, { id }) => expenses.deleteExpense(context, id),
});
