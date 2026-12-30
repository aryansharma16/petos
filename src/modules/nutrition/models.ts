import "server-only";
import { Schema, type Types } from "mongoose";
import { householdOwned } from "@/server/db/household-owned";
import { defineModel } from "@/server/db/model";
import type { Measure } from "./logic";
import { FOOD_KINDS, type FoodKind } from "./schema";

const MEASURES = ["g", "ml", "piece"];

/** One product in the household's food inventory. */
export type FoodItem = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  name: string;
  brand: string;
  kind: FoodKind;
  measure: Measure;
  /** What is left, in `measure`. */
  stock: number;
  /** Warn at or below this, in `measure`. */
  lowAt: number | null;
  /** Energy per 100 g, per 100 ml, or per piece. */
  kcal: number | null;
  notes: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const foodSchema = new Schema<FoodItem>(
  {
    name: { type: String, required: true },
    brand: { type: String, default: "" },
    kind: { type: String, enum: Object.keys(FOOD_KINDS), required: true },
    measure: { type: String, enum: MEASURES, required: true },
    stock: { type: Number, required: true },
    lowAt: { type: Number, default: null },
    kcal: { type: Number, default: null },
    notes: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
foodSchema.plugin(householdOwned);
foodSchema.index({ householdId: 1, name: 1 });

export const FoodItemModel = defineModel("FoodItem", foodSchema, "fooditems");

/** What one pet or group eats, and when. */
export type FeedingPlan = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  petId: Types.ObjectId | null;
  groupId: Types.ObjectId | null;
  foodId: Types.ObjectId;
  /** Each meal's amount, in the food's measure. */
  portion: number;
  /** How people say it, such as "1.5 cups". */
  portionLabel: string;
  /** "HH:MM" in the household's timezone, sorted. */
  times: string[];
  notes: string;
  active: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const planSchema = new Schema<FeedingPlan>(
  {
    petId: { type: Schema.Types.ObjectId, default: null },
    groupId: { type: Schema.Types.ObjectId, default: null },
    foodId: { type: Schema.Types.ObjectId, required: true },
    portion: { type: Number, required: true },
    portionLabel: { type: String, default: "" },
    times: { type: [String], required: true },
    notes: { type: String, default: "" },
    active: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, required: true, immutable: true },
  },
  { timestamps: true },
);
planSchema.plugin(householdOwned);
planSchema.index({ householdId: 1, foodId: 1 });

export const FeedingPlanModel = defineModel("FeedingPlan", planSchema, "feedingplans");

/** One meal given. The unique index makes logging the same meal twice impossible. */
export type FeedingLog = {
  _id: Types.ObjectId;
  householdId: Types.ObjectId;
  planId: Types.ObjectId;
  /** "YYYY-MM-DD HH:MM" in the household's timezone: the meal, not the moment it was logged. */
  scheduledFor: string;
  foodId: Types.ObjectId;
  /** Taken from stock, in the food's measure; given back if the log is undone. */
  amount: number;
  loggedAt: Date;
  loggedBy: Types.ObjectId;
};

const logSchema = new Schema<FeedingLog>({
  planId: { type: Schema.Types.ObjectId, required: true },
  scheduledFor: { type: String, required: true },
  foodId: { type: Schema.Types.ObjectId, required: true },
  amount: { type: Number, required: true },
  loggedAt: { type: Date, required: true },
  loggedBy: { type: Schema.Types.ObjectId, required: true },
});
logSchema.plugin(householdOwned);
logSchema.index({ householdId: 1, planId: 1, scheduledFor: 1 }, { unique: true });
logSchema.index({ householdId: 1, scheduledFor: 1 });

export const FeedingLogModel = defineModel("FeedingLog", logSchema, "feedinglogs");
