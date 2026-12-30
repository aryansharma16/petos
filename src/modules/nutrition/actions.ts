"use server";

import { householdAction } from "@/server/action";
import { idSchema, mealSchema, restockFoodSchema, saveFoodSchema, savePlanSchema } from "./schema";
import * as nutrition from "./service";

const limit = { name: "save-nutrition", max: 300, windowSeconds: 60 * 60 };

export const saveFood = householdAction({
  module: "nutrition",
  schema: saveFoodSchema,
  permission: "nutrition.edit",
  limit,
  handler: (context, input) => nutrition.saveFood(context, input),
});

export const restockFood = householdAction({
  module: "nutrition",
  schema: restockFoodSchema,
  permission: "nutrition.edit",
  handler: (context, { foodId, amount, unit }) => nutrition.restockFood(context, foodId, amount, unit),
});

export const deleteFood = householdAction({
  module: "nutrition",
  schema: idSchema,
  permission: "nutrition.edit",
  handler: (context, { id }) => nutrition.deleteFood(context, id),
});

export const savePlan = householdAction({
  module: "nutrition",
  schema: savePlanSchema,
  permission: "nutrition.edit",
  limit,
  handler: (context, input) => nutrition.savePlan(context, input),
});

export const deletePlan = householdAction({
  module: "nutrition",
  schema: idSchema,
  permission: "nutrition.edit",
  handler: (context, { id }) => nutrition.deletePlan(context, id),
});

export const logMeal = householdAction({
  module: "nutrition",
  schema: mealSchema,
  permission: "care.log",
  handler: (context, { planId, time }) => nutrition.logMeal(context, planId, time),
});

export const undoMeal = householdAction({
  module: "nutrition",
  schema: mealSchema,
  permission: "care.log",
  handler: (context, { planId, time }) => nutrition.undoMeal(context, planId, time),
});
