import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as householdActions from "@/modules/households/actions";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "@/modules/households/models";
import * as households from "@/modules/households/service";
import * as actions from "@/modules/nutrition/actions";
import { FeedingLogModel, FeedingPlanModel, FoodItemModel } from "@/modules/nutrition/models";
import { loadNutrition } from "@/modules/nutrition/service";
import * as petActions from "@/modules/pets/actions";
import { PetGroupModel, PetModel } from "@/modules/pets/models";
import { findHousehold } from "@/server/access/household";
import type { ActionResult } from "@/server/action";
import { AuditLogModel } from "@/server/audit";
import { connectDb } from "@/server/db/connection";
import { actAs, register } from "./helpers";

vi.mock("next/headers", async () => {
  const { browser } = await import("./helpers");
  return { headers: async () => browser.headers };
});

type Person = Awaited<ReturnType<typeof register>>;
const NO_PERMISSION = { ok: false, error: "You don't have permission to do that." };

function data<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

async function newHousehold() {
  const owner = await register();
  const details = { name: "The Millers", type: "FAMILY", timezone: "UTC", currency: "INR" } as const;
  const { id } = await households.createHousehold(owner.id, { ...details, requestId: randomUUID() });
  return { owner, id };
}

async function addPet(by: Person, householdId: string, name: string) {
  actAs(by);
  const pet = { name, species: "dog", breed: "", sex: "UNKNOWN", neutered: "UNKNOWN", birthDate: "", birthDateApproximate: false, microchip: "", acquiredOn: "", acquiredFrom: "", notes: "", attributes: {} } as const;
  return data(await petActions.createPet(householdId, { ...pet, requestId: randomUUID() })).id;
}

async function join(owner: Person, householdId: string, role: "MEMBER" | "CAREGIVER" | "VIEWER", petIds?: string[]) {
  const person = await register();
  actAs(owner);
  const scope = petIds ? { petScope: "SELECTED" as const, petIds, groupIds: [] } : {};
  const { token } = data(await householdActions.inviteMember(householdId, { email: person.email, role, accessEndsOn: "", ...scope }));
  actAs(person);
  data(await householdActions.acceptInvitation({ token }));
  return person;
}

const contextOf = async (person: Person, householdId: string) => (await findHousehold(person, householdId))!;

const food = (changes: object = {}) =>
  ({ name: "Orijen Six Fish", brand: "Orijen", kind: "DRY", stock: "2", stockUnit: "kg", lowAt: "", kcal: "380", notes: "", ...changes }) as const;
const plan = (petId: string, foodId: string, changes: object = {}) =>
  ({ subject: `pet:${petId}`, foodId, portion: "150", portionUnit: "g", portionLabel: "1.5 cups", times: "18:00, 07:30", notes: "", active: true, ...changes }) as const;

async function setUp() {
  const { owner, id } = await newHousehold();
  const milo = await addPet(owner, id, "Milo");
  actAs(owner);
  const foodId = data(await actions.saveFood(id, food())).id;
  const planId = data(await actions.savePlan(id, plan(milo, foodId))).id;
  return { owner, id, milo, foodId, planId };
}

beforeAll(async () => {
  await connectDb();
  await Promise.all(
    [HouseholdModel, HouseholdMemberModel, InvitationModel, PetModel, PetGroupModel, AuditLogModel, FoodItemModel, FeedingPlanModel, FeedingLogModel].map((model) => model.init()),
  );
});
beforeEach(() => actAs());

describe("meals", () => {
  it("logs a meal once even when two people log it at the same moment, and takes it from stock once", async () => {
    const { owner, id, planId, foodId } = await setUp();
    const member = await join(owner, id, "MEMBER");
    // Two phones send the same meal together.
    const results = await Promise.all(
      [owner, member].map(async (person) => {
        actAs(person);
        return actions.logMeal(id, { planId, time: "07:30" });
      }),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toEqual({ ok: false, error: "Test Person has already logged this meal." });
    expect(await FeedingLogModel.countDocuments({ householdId: id, planId })).toBe(1);
    expect((await FoodItemModel.findOne({ householdId: id, _id: foodId }).lean())!.stock).toBe(1850);

    const view = await loadNutrition(await contextOf(owner, id));
    expect(view.meals.map((meal) => [meal.time, Boolean(meal.log)])).toEqual([["07:30", true], ["18:00", false]]);
    expect(view.plans[0]).toMatchObject({ times: ["07:30", "18:00"], kcalPerDay: 1140 });
    expect(view.foods[0]).toMatchObject({ dailyUse: 300, daysLeft: 6, status: "LOW", usedBy: ["Milo"] });

    // Undo gives the portion back, and the meal can be logged again.
    actAs(owner);
    data(await actions.undoMeal(id, { planId, time: "07:30" }));
    expect((await FoodItemModel.findOne({ householdId: id, _id: foodId }).lean())!.stock).toBe(2000);
    data(await actions.logMeal(id, { planId, time: "07:30" }));
    expect(await actions.logMeal(id, { planId, time: "12:00" })).toMatchObject({ ok: false });
  });

  it("refuses paused plans and lets caregivers log only for their pets", async () => {
    const { owner, id, milo, foodId, planId } = await setUp();
    const luna = await addPet(owner, id, "Luna");
    actAs(owner);
    const lunaPlan = data(await actions.savePlan(id, plan(luna, foodId))).id;
    const sitter = await join(owner, id, "CAREGIVER", [milo]);

    actAs(sitter);
    data(await actions.logMeal(id, { planId, time: "07:30" }));
    expect(await actions.logMeal(id, { planId: lunaPlan, time: "07:30" })).toEqual({ ok: false, error: "This feeding plan was deleted, or you can no longer see it." });
    expect(await actions.savePlan(id, plan(milo, foodId))).toEqual(NO_PERMISSION);
    const seen = await loadNutrition(await contextOf(sitter, id));
    expect(seen.plans.map((p) => p.subjectName)).toEqual(["Milo"]);
    // Stock counts every plan, including ones the caregiver can't see.
    expect(seen.foods[0].dailyUse).toBe(600);

    actAs(owner);
    data(await actions.savePlan(id, { ...plan(milo, foodId), id: planId, active: false }));
    expect(await actions.logMeal(id, { planId, time: "18:00" })).toEqual({ ok: false, error: "This feeding plan is paused." });

    const viewer = await join(owner, id, "VIEWER");
    actAs(viewer);
    expect(await actions.logMeal(id, { planId: lunaPlan, time: "18:00" })).toEqual(NO_PERMISSION);
  });
});

describe("food inventory", () => {
  it("keeps units consistent between foods and plans", async () => {
    const { owner, id, milo, foodId, planId } = await setUp();
    actAs(owner);
    expect(await actions.savePlan(id, plan(milo, foodId, { portionUnit: "pieces" }))).toEqual({
      ok: false,
      error: "Orijen Six Fish is measured in kg or g. Use those units for the portion.",
    });
    expect(await actions.saveFood(id, { ...food({ stockUnit: "pieces" }), id: foodId })).toMatchObject({ ok: false });
    expect(await actions.restockFood(id, { foodId, amount: "3", unit: "pieces" })).toMatchObject({ ok: false });
    data(await actions.restockFood(id, { foodId, amount: "11.4", unit: "kg" }));
    expect((await FoodItemModel.findOne({ householdId: id, _id: foodId }).lean())!.stock).toBe(13400);

    expect(await actions.deleteFood(id, { id: foodId })).toEqual({ ok: false, error: "Feeding plans still use this food. Change or delete those plans first." });
    data(await actions.deletePlan(id, { id: planId }));
    data(await actions.deleteFood(id, { id: foodId }));
  });

  it("keeps foods and plans inside their household", async () => {
    const { id, foodId } = await setUp();
    const other = await setUp();
    actAs(other.owner);
    expect(await actions.savePlan(other.id, plan(other.milo, foodId))).toMatchObject({ ok: false });
    expect(await actions.restockFood(other.id, { foodId, amount: "1", unit: "kg" })).toMatchObject({ ok: false });
    expect(await actions.deleteFood(other.id, { id: foodId })).toMatchObject({ ok: false });
    expect(await FoodItemModel.countDocuments({ householdId: id })).toBe(1);
  });
});
