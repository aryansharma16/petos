import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "./schema";

export type Expense = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  date: string;
  category: ExpenseCategory;
  /** Whole minor units in `currency`. */
  amountMinor: number;
  currency: string;
  description: string;
  petId: Types.ObjectId | null;
  groupId: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const schema = new Schema<Expense>(
  {
    date: { type: String, required: true },
    category: { type: String, enum: Object.keys(EXPENSE_CATEGORIES), required: true },
    amountMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    description: { type: String, required: true },
    petId: { type: Schema.Types.ObjectId, default: null },
    groupId: { type: Schema.Types.ObjectId, default: null },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
schema.plugin(householdOwned);
schema.index({ householdId: 1, date: -1 });

export const ExpenseModel = defineModel("Expense", schema, "expenses");
