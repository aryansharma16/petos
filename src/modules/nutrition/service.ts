import "server-only";
import type { ClientSession } from "mongoose";
import { dateIn } from "@/lib/dates";
import { namesOfUsers } from "@/modules/accounts/service";
import { listGroups, listPets, requireGroup, requirePet } from "@/modules/pets/service";
import { parseSubject } from "@/modules/reminders/schema";
import { moduleAccessIn, type HouseholdContext } from "@/server/access/household";
import { ActionError } from "@/server/action-error";
import { audit } from "@/server/audit";
import { inTransaction } from "@/server/db/connection";
import { caloriesPerDay, formatAmount, parseTimes, stockOf, toBase, type Measure, type StockStatus } from "./logic";
import { FeedingLogModel, FeedingPlanModel, FoodItemModel, type FeedingLog, type FeedingPlan, type FoodItem } from "./models";
import type { FoodKind, SaveFoodInput, SavePlanInput } from "./schema";

const FOOD_GONE = "This food was deleted, or you can no longer see it.";
const PLAN_GONE = "This feeding plan was deleted, or you can no longer see it.";
const MEASURE_WORDS: Record<Measure, string> = { g: "kg or g", ml: "litres or ml", piece: "pieces" };

const today = ({ household }: HouseholdContext) => dateIn(new Date(), household.timezone);
const subjectOf = (plan: Pick<FeedingPlan, "petId" | "groupId">) => (plan.petId ? `pet:${plan.petId}` : `group:${plan.groupId}`);

/** The pets and groups this person sees, as "pet:<id>" keys with names. Active ones can get new plans. */
async function subjects(context: HouseholdContext) {
  const groupsOpen = moduleAccessIn(context, "groups") === "open";
  const [pets, groups] = await Promise.all([listPets(context), groupsOpen ? listGroups(context) : []]);
  const all = [
    ...pets.map((pet) => ({ key: `pet:${pet.id}`, name: pet.name, species: pet.species, active: pet.status === "ACTIVE" })),
    ...groups.map((group) => ({ key: `group:${group.id}`, name: group.name, species: group.species, active: group.status === "ACTIVE" })),
  ];
  return new Map(all.map((subject) => [subject.key, subject]));
}

/** Plans for pets and groups this person sees. */
async function visiblePlans(context: HouseholdContext, seen: Map<string, unknown>) {
  const plans = await FeedingPlanModel.find({ householdId: context.household.id }).sort({ createdAt: 1 }).lean<FeedingPlan[]>();
  return plans.filter((plan) => seen.has(subjectOf(plan)));
}

export type FoodView = {
  id: string; name: string; brand: string; kind: FoodKind; measure: Measure;
  stock: number; lowAt: number | null; kcal: number | null; notes: string;
  dailyUse: number; daysLeft: number | null; status: StockStatus; usedBy: string[];
};
export type PlanView = {
  id: string; subject: string; subjectName: string; foodId: string; foodName: string; measure: Measure;
  portion: number; portionLabel: string; times: string[]; notes: string; active: boolean; kcalPerDay: number | null;
};
export type MealView = {
  planId: string; time: string; subjectName: string; foodName: string; portion: string;
  log: { by: string; at: string } | null;
};

/** Everything on the nutrition page. People who see only some pets see only the foods their plans use. */
export async function loadNutrition(context: HouseholdContext) {
  const day = today(context);
  const seen = await subjects(context);
  const plans = await visiblePlans(context, seen);
  const foodFilter = context.petScope.all ? {} : { _id: { $in: plans.map((plan) => plan.foodId) } };
  const foods = await FoodItemModel.find({ householdId: context.household.id, ...foodFilter }).sort({ name: 1 }).lean<FoodItem[]>();
  const foodsById = new Map(foods.map((food) => [String(food._id), food]));
  // Stock is used by every plan in the household, including ones this person can't see.
  const allPlans = context.petScope.all
    ? plans
    : await FeedingPlanModel.find({ householdId: context.household.id, foodId: { $in: foods.map((food) => food._id) } }).lean<FeedingPlan[]>();
  const usePerDay = (foodId: string) =>
    allPlans.filter((plan) => plan.active && String(plan.foodId) === foodId).reduce((sum, plan) => sum + plan.portion * plan.times.length, 0);

  const planViews: PlanView[] = plans.flatMap((plan) => {
    const food = foodsById.get(String(plan.foodId));
    if (!food) return [];
    const subject = seen.get(subjectOf(plan))!;
    return [{
      id: String(plan._id), subject: subjectOf(plan), subjectName: subject.name, foodId: String(food._id), foodName: food.name,
      measure: food.measure, portion: plan.portion, portionLabel: plan.portionLabel, times: plan.times, notes: plan.notes,
      active: plan.active, kcalPerDay: caloriesPerDay(food.kcal, food.measure, plan.portion * plan.times.length),
    }];
  });

  const activePlans = planViews.filter((plan) => plan.active && seen.get(plan.subject)?.active);
  const logs = await FeedingLogModel.find({
    householdId: context.household.id,
    planId: { $in: activePlans.map((plan) => plan.id) },
    scheduledFor: { $gte: `${day} 00:00`, $lte: `${day} 23:59` },
  }).lean<FeedingLog[]>();
  const names = await namesOfUsers(logs.map((log) => log.loggedBy));
  const logOf = (planId: string, time: string) => logs.find((log) => String(log.planId) === planId && log.scheduledFor === `${day} ${time}`);

  const meals: MealView[] = activePlans
    .flatMap((plan) =>
      plan.times.map((time) => {
        const log = logOf(plan.id, time);
        return {
          planId: plan.id, time, subjectName: plan.subjectName, foodName: plan.foodName,
          portion: plan.portionLabel || formatAmount(plan.portion, plan.measure),
          log: log ? { by: names.get(String(log.loggedBy)) ?? "Someone", at: log.loggedAt.toISOString() } : null,
        };
      }),
    )
    .sort((a, b) => a.time.localeCompare(b.time) || a.subjectName.localeCompare(b.subjectName));

  const foodViews: FoodView[] = foods.map((food) => {
    const id = String(food._id);
    const dailyUse = usePerDay(id);
    return {
      id, name: food.name, brand: food.brand, kind: food.kind, measure: food.measure, stock: food.stock,
      lowAt: food.lowAt, kcal: food.kcal, notes: food.notes, dailyUse, ...stockOf(food, dailyUse),
      usedBy: [...new Set(planViews.filter((plan) => plan.foodId === id).map((plan) => plan.subjectName))],
    };
  });

  return {
    today: day,
    meals,
    plans: planViews,
    foods: foodViews,
    /** Choices for new plans: active pets and groups. */
    subjects: [...seen.values()].filter((subject) => subject.active).map(({ key, name }) => ({ value: key, label: name })),
  };
}

export type NutritionData = Awaited<ReturnType<typeof loadNutrition>>;

// Foods

function foodFields(input: SaveFoodInput) {
  const stock = toBase(input.stock, input.stockUnit);
  return {
    name: input.name,
    brand: input.brand,
    kind: input.kind,
    measure: stock.measure,
    stock: stock.amount,
    lowAt: input.lowAt ? toBase(input.lowAt, input.stockUnit).amount : null,
    kcal: input.kcal ? Number(input.kcal) : null,
    notes: input.notes,
  };
}

/** The food inventory belongs to the whole household, so only people who see every pet change it. */
function requireFullScope({ petScope }: HouseholdContext) {
  if (!petScope.all) throw new ActionError("You can only see some of this household's pets, so you can't change the food inventory.");
}

export async function saveFood(context: HouseholdContext, input: SaveFoodInput) {
  requireFullScope(context);
  const { user, household } = context;
  const fields = foodFields(input);
  return inTransaction(async (session) => {
    if (input.id) {
      const food = await FoodItemModel.findOne({ householdId: household.id, _id: input.id }, null, { session }).lean<FoodItem>();
      if (!food) throw new ActionError(FOOD_GONE);
      if (food.measure !== fields.measure && (await FeedingPlanModel.exists({ householdId: household.id, foodId: input.id }).session(session))) {
        throw new ActionError(`Feeding plans measure this food in ${MEASURE_WORDS[food.measure]}, so keep using those units.`);
      }
      await FoodItemModel.updateOne({ householdId: household.id, _id: input.id }, { $set: fields }, { session });
      await audit("food.updated", user.id, input.id, { householdId: household.id, session });
      return { id: input.id };
    }
    const [food] = await FoodItemModel.create([{ ...fields, householdId: household.id, createdBy: user.id }], { session });
    await audit("food.created", user.id, food._id, { householdId: household.id, session });
    return { id: String(food._id) };
  });
}

/** Adds what was bought to what is left. */
export async function restockFood(context: HouseholdContext, foodId: string, amount: string, unit: Parameters<typeof toBase>[1]) {
  requireFullScope(context);
  const { user, household } = context;
  const added = toBase(amount, unit);
  await inTransaction(async (session) => {
    const food = await FoodItemModel.findOne({ householdId: household.id, _id: foodId }, null, { session }).lean<FoodItem>();
    if (!food) throw new ActionError(FOOD_GONE);
    if (food.measure !== added.measure) throw new ActionError(`Enter the amount in ${MEASURE_WORDS[food.measure]}.`);
    // Stock can be below zero when meals were logged without enough recorded; a restock starts again from zero.
    await FoodItemModel.updateOne({ householdId: household.id, _id: foodId }, { $set: { stock: Math.max(food.stock, 0) + added.amount } }, { session });
    await audit("food.restocked", user.id, foodId, { householdId: household.id, session, details: { amount: formatAmount(added.amount, added.measure) } });
  });
}

export async function deleteFood(context: HouseholdContext, foodId: string) {
  requireFullScope(context);
  const { user, household } = context;
  await inTransaction(async (session) => {
    if (await FeedingPlanModel.exists({ householdId: household.id, foodId }).session(session)) {
      throw new ActionError("Feeding plans still use this food. Change or delete those plans first.");
    }
    const { deletedCount } = await FoodItemModel.deleteOne({ householdId: household.id, _id: foodId }, { session });
    if (!deletedCount) throw new ActionError(FOOD_GONE);
    await audit("food.deleted", user.id, foodId, { householdId: household.id, session });
  });
}

// Plans

async function requireSubject(context: HouseholdContext, subject: string) {
  const { petId, groupId } = parseSubject(subject);
  if (petId) await requirePet(context, petId);
  if (groupId) await requireGroup(context, groupId);
  return { petId, groupId };
}

/** A plan this person can see, or an error. */
async function findPlan(context: HouseholdContext, planId: string, session?: ClientSession) {
  const plan = await FeedingPlanModel.findOne({ householdId: context.household.id, _id: planId }, null, { session }).lean<FeedingPlan>();
  if (!plan) throw new ActionError(PLAN_GONE);
  const { petId, groupId } = plan;
  try {
    if (petId) await requirePet(context, String(petId));
    if (groupId) await requireGroup(context, String(groupId));
  } catch {
    throw new ActionError(PLAN_GONE);
  }
  return plan;
}

export async function savePlan(context: HouseholdContext, input: SavePlanInput) {
  const { user, household } = context;
  const links = await requireSubject(context, input.subject);
  const food = await FoodItemModel.findOne({ householdId: household.id, _id: input.foodId }).lean<FoodItem>();
  if (!food) throw new ActionError(FOOD_GONE);
  const portion = toBase(input.portion, input.portionUnit);
  if (portion.measure !== food.measure) throw new ActionError(`${food.name} is measured in ${MEASURE_WORDS[food.measure]}. Use those units for the portion.`);
  const fields = {
    ...links,
    foodId: input.foodId,
    portion: portion.amount,
    portionLabel: input.portionLabel,
    times: parseTimes(input.times)!,
    notes: input.notes,
    active: input.active,
  };
  return inTransaction(async (session) => {
    if (input.id) {
      await findPlan(context, input.id, session);
      await FeedingPlanModel.updateOne({ householdId: household.id, _id: input.id }, { $set: fields }, { session });
      await audit("feedingPlan.updated", user.id, input.id, { householdId: household.id, session });
      return { id: input.id };
    }
    const [plan] = await FeedingPlanModel.create([{ ...fields, householdId: household.id, createdBy: user.id }], { session });
    await audit("feedingPlan.created", user.id, plan._id, { householdId: household.id, session });
    return { id: String(plan._id) };
  });
}

/** Deleting a plan keeps its past meals out of view but leaves the stock as it is. */
export async function deletePlan(context: HouseholdContext, planId: string) {
  const { user, household } = context;
  await findPlan(context, planId);
  await inTransaction(async (session) => {
    await FeedingPlanModel.deleteOne({ householdId: household.id, _id: planId }, { session });
    await FeedingLogModel.deleteMany({ householdId: household.id, planId }, { session });
    await audit("feedingPlan.deleted", user.id, planId, { householdId: household.id, session });
  });
}

// Meals

const isDuplicate = (error: unknown) => (error as { code?: number }).code === 11000;

/**
 * Records today's meal at `time` as given and takes its portion from stock. The unique index on
 * plan and meal time means a second log of the same meal fails, even from two phones at once.
 */
export async function logMeal(context: HouseholdContext, planId: string, time: string) {
  const plan = await findPlan(context, planId);
  if (!plan.active) throw new ActionError("This feeding plan is paused.");
  if (!plan.times.includes(time)) throw new ActionError("This meal time is no longer in the plan. Reload the page.");
  const scheduledFor = `${today(context)} ${time}`;
  const { household, user } = context;
  try {
    await inTransaction(async (session) => {
      await FeedingLogModel.create(
        [{ householdId: household.id, planId, scheduledFor, foodId: plan.foodId, amount: plan.portion, loggedAt: new Date(), loggedBy: user.id }],
        { session },
      );
      await FoodItemModel.updateOne({ householdId: household.id, _id: plan.foodId }, { $inc: { stock: -plan.portion } }, { session });
    });
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    const existing = await FeedingLogModel.findOne({ householdId: household.id, planId, scheduledFor }).lean<FeedingLog>();
    const by = existing ? (await namesOfUsers([existing.loggedBy])).get(String(existing.loggedBy)) : null;
    throw new ActionError(`${by ?? "Someone"} has already logged this meal.`);
  }
}

/** Takes back today's log of a meal and returns its portion to stock. */
export async function undoMeal(context: HouseholdContext, planId: string, time: string) {
  await findPlan(context, planId);
  const { household } = context;
  const scheduledFor = `${today(context)} ${time}`;
  await inTransaction(async (session) => {
    const log = await FeedingLogModel.findOneAndDelete({ householdId: household.id, planId, scheduledFor }, { session }).lean<FeedingLog>();
    if (!log) throw new ActionError("This meal isn't logged.");
    await FoodItemModel.updateOne({ householdId: household.id, _id: log.foodId }, { $inc: { stock: log.amount } }, { session });
  });
}

/** Used when a household is deleted. */
export async function deleteAllIn(householdId: string, session: ClientSession) {
  await FeedingLogModel.deleteMany({ householdId }, { session });
  await FeedingPlanModel.deleteMany({ householdId }, { session });
  await FoodItemModel.deleteMany({ householdId }, { session });
}

