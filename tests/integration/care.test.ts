import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, dateIn } from "@/lib/dates";
import * as activityActions from "@/modules/activities/actions";
import { ActivityModel } from "@/modules/activities/models";
import { loadActivities } from "@/modules/activities/service";
import * as expenseActions from "@/modules/expenses/actions";
import { ExpenseModel } from "@/modules/expenses/models";
import { canSeeExpenses, changeFromLastMonth, loadExpenses } from "@/modules/expenses/service";
import { previousMonth } from "@/modules/expenses/schema";
import * as habitatActions from "@/modules/habitats/actions";
import { HabitatLogModel, HabitatModel } from "@/modules/habitats/models";
import { loadHabitats } from "@/modules/habitats/service";
import * as healthActions from "@/modules/health/actions";
import { VetVisitModel } from "@/modules/health/models";
import * as householdActions from "@/modules/households/actions";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "@/modules/households/models";
import * as households from "@/modules/households/service";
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
const today = () => dateIn(new Date(), "UTC");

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
  const pet = { name, species: "fish", breed: "", sex: "UNKNOWN", neutered: "UNKNOWN", birthDate: "", birthDateApproximate: false, microchip: "", acquiredOn: "", acquiredFrom: "", notes: "", attributes: {} } as const;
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

const expense = (changes: object = {}) =>
  ({ date: today(), category: "FOOD", amount: "1,500", description: "Kibble", subject: "", ...changes }) as const;
const activity = (petId: string, changes: object = {}) =>
  ({ subject: `pet:${petId}`, type: "WALK", date: today(), time: "07:00", minutes: "45", distance: "2.5", notes: "", ...changes }) as const;
const habitat = (residents: string[], changes: object = {}) =>
  ({ name: "Living room tank", type: "AQUARIUM", size: "120 litres", residents, notes: "", ...changes }) as const;
const reading = (changes: object = {}) =>
  ({ date: today(), time: "", temperature: "25.5", humidity: "", ph: "7.2", ammonia: "", nitrite: "", nitrate: "", notes: "", ...changes }) as const;

beforeAll(async () => {
  await connectDb();
  await Promise.all(
    [HouseholdModel, HouseholdMemberModel, InvitationModel, PetModel, PetGroupModel, AuditLogModel, ExpenseModel, VetVisitModel, ActivityModel, HabitatModel, HabitatLogModel].map((model) => model.init()),
  );
});
beforeEach(() => actAs());

describe("expenses", () => {
  it("totals a month with vet visit costs and compares it with the month before", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(owner);
    const month = today().slice(0, 7);
    data(await expenseActions.saveExpense(id, expense()));
    data(await expenseActions.saveExpense(id, expense({ category: "GROOMING", amount: "500.50", subject: `pet:${milo}` })));
    data(await expenseActions.saveExpense(id, expense({ date: `${previousMonth(month)}-15`, amount: "1000" })));
    data(await healthActions.saveHealthItem(id, { kind: "visit", petId: milo, date: today(), reason: "Check-up", clinic: "", vet: "", outcome: "", cost: "1,000" }));

    const result = await loadExpenses(await contextOf(owner, id));
    expect(result.rows).toHaveLength(3);
    expect(result.rows.find((row) => row.source === "visit")).toMatchObject({ category: "VET", subjectName: "Milo", amountMinor: 100000 });
    expect(result.total).toEqual([{ currency: "INR", minor: 300050 }]);
    expect(result.previousTotal).toEqual([{ currency: "INR", minor: 100000 }]);
    expect(changeFromLastMonth(result, "INR")).toBe(200);
  });

  it("is closed to people without the permission and to people limited to some pets", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const caregiver = await join(owner, id, "CAREGIVER");
    expect(await expenseActions.saveExpense(id, expense())).toEqual(NO_PERMISSION);
    await expect(loadExpenses(await contextOf(caregiver, id))).rejects.toThrow();
    // Even with the permission (an admin can grant it to caregivers), a limited scope keeps costs closed.
    const owners = await contextOf(owner, id);
    expect(canSeeExpenses(owners)).toBe(true);
    expect(canSeeExpenses({ ...owners, petScope: { all: false, petIds: [milo], groupIds: [] } })).toBe(false);
  });

  it("refuses future dates and amounts with too many decimals", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    expect(await expenseActions.saveExpense(id, expense({ date: addDays(today(), 2) }))).toMatchObject({ ok: false, error: "The date can't be in the future." });
    expect(await expenseActions.saveExpense(id, expense({ amount: "10.505" }))).toMatchObject({ ok: false });
  });
});

describe("activities", () => {
  it("lets caregivers log for their pets only, and change only their own entries", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const luna = await addPet(owner, id, "Luna");
    const caregiver = await join(owner, id, "CAREGIVER", [milo]);

    actAs(caregiver);
    const walk = data(await activityActions.saveActivity(id, activity(milo))).id;
    expect(await activityActions.saveActivity(id, activity(luna))).toMatchObject({ ok: false });

    actAs(owner);
    const ownersWalk = data(await activityActions.saveActivity(id, activity(milo, { type: "PLAY", distance: "" }))).id;
    actAs(caregiver);
    expect(await activityActions.deleteActivity(id, { id: ownersWalk })).toMatchObject({ ok: false, error: "Only the person who logged it can change it." });

    const seen = await loadActivities(await contextOf(caregiver, id));
    expect(seen.subjects.map((s) => s.label)).toEqual(["Milo"]);
    expect(seen.items.find((item) => item.id === walk)).toMatchObject({ canChange: true, minutes: 45, distanceM: 2500 });
    expect(seen.items.find((item) => item.id === ownersWalk)).toMatchObject({ canChange: false, distanceM: null });
    expect(seen.week).toEqual([{ subject: `pet:${milo}`, name: "Milo", count: 2, minutes: 90 }]);

    actAs(owner);
    data(await activityActions.deleteActivity(id, { id: walk }));
    expect(await ActivityModel.countDocuments({ householdId: id })).toBe(1);
  });
});

describe("habitats", () => {
  it("records readings and maintenance, and shows a habitat to people who see one of its residents", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const luna = await addPet(owner, id, "Luna");
    actAs(owner);
    const tank = data(await habitatActions.saveHabitat(id, habitat([`pet:${milo}`]))).id;
    data(await habitatActions.saveHabitat(id, habitat([`pet:${luna}`], { name: "Hutch", type: "HUTCH" })));
    data(await habitatActions.saveHabitatLog(id, { kind: "READING", habitatId: tank, reading: reading() }));
    data(await habitatActions.saveHabitatLog(id, { kind: "MAINTENANCE", habitatId: tank, maintenance: { date: today(), task: "WATER_CHANGE", notes: "25%" } }));

    const caregiver = await join(owner, id, "CAREGIVER", [milo]);
    const seen = await loadHabitats(await contextOf(caregiver, id));
    expect(seen.habitats.map((h) => h.name)).toEqual(["Living room tank"]);
    expect(seen.habitats[0]).toMatchObject({
      residents: [{ key: `pet:${milo}`, name: "Milo" }],
      latestReading: { values: { temperature: 25.5, ph: 7.2 } },
      lastMaintenance: { task: "WATER_CHANGE", notes: "25%" },
    });

    actAs(caregiver);
    data(await habitatActions.saveHabitatLog(id, { kind: "READING", habitatId: tank, reading: reading({ ph: "7.0" }) }));
    expect(await habitatActions.saveHabitat(id, habitat([]))).toEqual(NO_PERMISSION);
    const hutch = (await HabitatModel.findOne({ householdId: id, name: "Hutch" }))!;
    expect(await habitatActions.saveHabitatLog(id, { kind: "READING", habitatId: String(hutch._id), reading: reading() })).toMatchObject({ ok: false });
  });

  it("refuses an empty reading and residents from another household", async () => {
    const { owner, id } = await newHousehold();
    const other = await newHousehold();
    const stranger = await addPet(other.owner, other.id, "Rex");
    actAs(owner);
    const tank = data(await habitatActions.saveHabitat(id, habitat([]))).id;
    expect(await habitatActions.saveHabitatLog(id, { kind: "READING", habitatId: tank, reading: reading({ temperature: "", ph: "" }) })).toMatchObject({ ok: false });
    expect(await habitatActions.saveHabitat(id, habitat([`pet:${stranger}`]))).toMatchObject({ ok: false });
  });

  it("deletes its log with it", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    const tank = data(await habitatActions.saveHabitat(id, habitat([]))).id;
    data(await habitatActions.saveHabitatLog(id, { kind: "READING", habitatId: tank, reading: reading() }));
    data(await habitatActions.deleteHabitat(id, { id: tank }));
    expect(await HabitatLogModel.countDocuments({ householdId: id })).toBe(0);
  });
});
