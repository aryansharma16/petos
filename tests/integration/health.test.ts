import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, dateIn } from "@/lib/dates";
import { AppModuleModel } from "@/modules/admin/models";
import * as healthActions from "@/modules/health/actions";
import { MedicationLogModel, VaccinationModel } from "@/modules/health/models";
import { loadHealth } from "@/modules/health/service";
import * as householdActions from "@/modules/households/actions";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "@/modules/households/models";
import * as households from "@/modules/households/service";
import * as nutritionActions from "@/modules/nutrition/actions";
import * as expenseActions from "@/modules/expenses/actions";
import * as activityActions from "@/modules/activities/actions";
import * as habitatActions from "@/modules/habitats/actions";
import * as identityActions from "@/modules/identity/actions";
import * as paperActions from "@/modules/papers/actions";
import * as vetActions from "@/modules/vets/actions";
import * as petActions from "@/modules/pets/actions";
import { PetGroupModel, PetModel } from "@/modules/pets/models";
import * as reminderActions from "@/modules/reminders/actions";
import { loadAgenda } from "@/modules/reminders/agenda";
import { ReminderModel } from "@/modules/reminders/models";
import { forgetConfig } from "@/server/access/config";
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
const NO_ACCESS = { ok: false, error: "You no longer have access to this household." };
const PET_GONE = { ok: false, error: "This pet was deleted, or you can no longer see it." };
const UNAVAILABLE = { ok: false, error: "This part of PetOS isn't available." };

function data<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

const today = () => dateIn(new Date(), "Asia/Kolkata");

async function newHousehold() {
  const owner = await register();
  const details = { name: "The Millers", type: "FAMILY", timezone: "Asia/Kolkata", currency: "INR" } as const;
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

const vaccination = (petId: string, nextDueOn = addDays(today(), 10)) =>
  ({ kind: "vaccination", petId, vaccine: "Rabies", givenOn: addDays(today(), -355), nextDueOn, clinic: "Oakwood", vet: "Dr. Patel", notes: "" }) as const;
const medication = (petId: string) =>
  ({ kind: "medication", petId, name: "Dasuquin", dose: "1 chew", frequency: "TWICE_DAILY", instructions: "", startOn: today(), endOn: "" }) as const;
const visit = (petId: string, cost = "1,200.50") =>
  ({ kind: "visit", petId, date: today(), reason: "Check-up", clinic: "", vet: "", outcome: "", cost }) as const;
const reminder = (subject = "", changes: object = {}) =>
  ({ title: "Clean the filter", dueOn: today(), time: "", repeat: "NONE", subject, assigneeId: "", notes: "", ...changes }) as const;

beforeAll(async () => {
  await connectDb();
  await Promise.all(
    [HouseholdModel, HouseholdMemberModel, InvitationModel, PetModel, PetGroupModel, AuditLogModel, VaccinationModel, ReminderModel].map((model) => model.init()),
  );
});
beforeEach(async () => {
  await AppModuleModel.deleteMany({});
  forgetConfig();
  actAs();
});

describe("health records", () => {
  it("shows an upcoming vaccination as a reminder until the next dose is recorded", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(owner);
    data(await healthActions.saveHealthItem(id, vaccination(milo)));

    const agenda = await loadAgenda(await contextOf(owner, id));
    const due = agenda.items.filter((item) => item.kind === "vaccination");
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ title: "Rabies booster", subjectName: "Milo", dueOn: addDays(today(), 10) });

    // Recording the booster (typed differently) replaces the reminder with one a year away.
    data(await healthActions.saveHealthItem(id, { ...vaccination(milo, addDays(today(), 365)), vaccine: " rabies", givenOn: today() }));
    const after = await loadAgenda(await contextOf(owner, id));
    expect(after.items.filter((item) => item.kind === "vaccination")).toHaveLength(0);
  });

  it("refuses future dates, bad amounts, and entries for pets from another household", async () => {
    const { owner, id } = await newHousehold();
    const other = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const stranger = await addPet(other.owner, other.id, "Rex");
    actAs(owner);
    expect(await healthActions.saveHealthItem(id, { ...visit(milo), date: addDays(today(), 2) })).toEqual({ ok: false, error: "The visit date can't be in the future." });
    expect(await healthActions.saveHealthItem(id, visit(milo, "12.345"))).toMatchObject({ ok: false });
    expect(await healthActions.saveHealthItem(id, vaccination(stranger))).toEqual(PET_GONE);

    const saved = data(await healthActions.saveHealthItem(id, visit(milo)));
    const health = await loadHealth(await contextOf(owner, id));
    expect(health.visits).toEqual([expect.objectContaining({ id: saved.id, costMinor: 120050, currency: "INR" })]);

    // Someone else's entry can't be changed or deleted through this household.
    actAs(other.owner);
    expect(await healthActions.saveHealthItem(other.id, { ...visit(stranger), id: saved.id })).toMatchObject({ ok: false });
    expect(await healthActions.deleteHealthItem(other.id, { kind: "visit", id: saved.id })).toMatchObject({ ok: false });
    actAs(owner);
    expect((await loadHealth(await contextOf(owner, id))).visits).toHaveLength(1);
  });

  it("lets caregivers log doses for their pets only, hides costs from them, and keeps viewers to reading", async () => {
    const { owner, id } = await newHousehold();
    const [milo, luna] = [await addPet(owner, id, "Milo"), await addPet(owner, id, "Luna")];
    actAs(owner);
    const miloMed = data(await healthActions.saveHealthItem(id, medication(milo))).id;
    const lunaMed = data(await healthActions.saveHealthItem(id, medication(luna))).id;
    data(await healthActions.saveHealthItem(id, visit(milo)));

    const sitter = await join(owner, id, "CAREGIVER", [milo]);
    actAs(sitter);
    expect(await healthActions.saveHealthItem(id, visit(milo))).toEqual(NO_PERMISSION);
    expect(await healthActions.giveMedication(id, { medicationId: lunaMed })).toEqual(PET_GONE);
    data(await healthActions.giveMedication(id, { medicationId: miloMed }));
    // A second tap moments later counts once.
    expect(await healthActions.giveMedication(id, { medicationId: miloMed })).toEqual({ ok: false, error: "This dose was marked as given a moment ago." });

    const seen = await loadHealth(await contextOf(sitter, id));
    expect(seen.pets.map((pet) => pet.name)).toEqual(["Milo"]);
    expect(seen.medications).toHaveLength(1);
    expect(seen.medications[0]).toMatchObject({ lastGiven: { by: "Test Person" }, state: { givenToday: 1, perDay: 2, due: true } });
    expect(seen.visits[0].costMinor).toBeNull();

    const viewer = await join(owner, id, "VIEWER");
    actAs(viewer);
    expect(await healthActions.giveMedication(id, { medicationId: miloMed })).toEqual(NO_PERMISSION);
    expect((await loadHealth(await contextOf(viewer, id))).medications).toHaveLength(2);
  });

  it("keeps a member's cost when someone who can't see costs edits the visit", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const member = await join(owner, id, "MEMBER");
    actAs(owner);
    const saved = data(await healthActions.saveHealthItem(id, visit(milo)));
    // Take the expenses permission away from members, as an admin could.
    const { RolePermissionModel } = await import("@/modules/admin/models");
    await RolePermissionModel.create({ _id: "household:MEMBER", grant: [], revoke: ["expenses.manage"], updatedBy: owner.id });
    forgetConfig();
    actAs(member);
    data(await healthActions.saveHealthItem(id, { ...visit(milo, ""), id: saved.id, reason: "Check-up and nails" }));
    await RolePermissionModel.deleteMany({});
    forgetConfig();
    const [stored] = (await loadHealth(await contextOf(owner, id))).visits;
    expect(stored).toMatchObject({ reason: "Check-up and nails", costMinor: 120050 });
  });

  it("refuses outsiders, and vaccinations when that module is off", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(await register());
    expect(await healthActions.saveHealthItem(id, vaccination(milo))).toEqual(NO_ACCESS);

    await AppModuleModel.create({ _id: "vaccinations", state: "INACTIVE", updatedBy: owner.id });
    forgetConfig();
    actAs(owner);
    expect(await healthActions.saveHealthItem(id, vaccination(milo))).toEqual(UNAVAILABLE);
    data(await healthActions.saveHealthItem(id, visit(milo)));
    expect((await loadAgenda(await contextOf(owner, id))).items).toHaveLength(0);
  });

  it("hides a deleted pet's records", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(owner);
    data(await healthActions.saveHealthItem(id, vaccination(milo)));
    data(await petActions.deletePet(id, { petId: milo }));
    const health = await loadHealth(await contextOf(owner, id));
    expect(health.vaccinations).toHaveLength(0);
    expect((await loadAgenda(await contextOf(owner, id))).items).toHaveLength(0);
  });

  it("deletes a medication's dose log with it", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(owner);
    const medicationId = data(await healthActions.saveHealthItem(id, medication(milo))).id;
    data(await healthActions.giveMedication(id, { medicationId }));
    data(await healthActions.deleteHealthItem(id, { kind: "medication", id: medicationId }));
    expect(await MedicationLogModel.countDocuments({ householdId: id })).toBe(0);
  });
});

describe("reminders", () => {
  it("moves a repeating reminder to its next date, and counts two people finishing it once", async () => {
    const { owner, id } = await newHousehold();
    const member = await join(owner, id, "MEMBER");
    actAs(owner);
    const anchor = addDays(today(), -14);
    const { id: reminderId } = data(await reminderActions.saveReminder(id, reminder("", { dueOn: anchor, repeat: "WEEKLY" })));

    // Finished late: the next date is the first repeat after today, not another overdue one.
    actAs(member);
    const done = data(await reminderActions.completeReminder(id, { id: reminderId, dueOn: anchor }));
    expect(done.nextDueOn).toBe(addDays(today(), 7));
    actAs(owner);
    expect(await reminderActions.completeReminder(id, { id: reminderId, dueOn: anchor })).toEqual({
      ok: false,
      error: "Someone has just finished this reminder. Reload the page to see it.",
    });

    const oneOff = data(await reminderActions.saveReminder(id, reminder())).id;
    data(await reminderActions.completeReminder(id, { id: oneOff, dueOn: today() }));
    const agenda = await loadAgenda(await contextOf(owner, id));
    expect(agenda.items.map((item) => item.title)).toEqual(["Clean the filter"]);
    expect(agenda.done.map((item) => item.id).sort()).toEqual([reminderId, oneOff].sort());
  });

  it("shows caregivers only reminders for their pets or assigned to them", async () => {
    const { owner, id } = await newHousehold();
    const [milo, luna] = [await addPet(owner, id, "Milo"), await addPet(owner, id, "Luna")];
    const sitter = await join(owner, id, "CAREGIVER", [milo]);
    actAs(owner);
    data(await reminderActions.saveReminder(id, reminder(`pet:${milo}`, { title: "Walk Milo" })));
    data(await reminderActions.saveReminder(id, reminder(`pet:${luna}`, { title: "Brush Luna" })));
    data(await reminderActions.saveReminder(id, reminder("", { title: "Buy food" })));
    data(await reminderActions.saveReminder(id, reminder("", { title: "Water plants", assigneeId: sitter.id })));
    // Someone outside the household can't be assigned.
    expect(await reminderActions.saveReminder(id, reminder("", { assigneeId: (await register()).id }))).toMatchObject({ ok: false });

    const seen = await loadAgenda(await contextOf(sitter, id));
    expect(seen.items.map((item) => item.title).sort()).toEqual(["Walk Milo", "Water plants"]);
    const lunaReminder = await ReminderModel.findOne({ householdId: id, title: "Brush Luna" }).lean();
    actAs(sitter);
    expect(await reminderActions.completeReminder(id, { id: String(lunaReminder!._id), dueOn: today() })).toEqual({
      ok: false,
      error: "This reminder was deleted, or you can no longer see it.",
    });
    expect(await reminderActions.saveReminder(id, reminder())).toEqual(NO_PERMISSION);
  });
});

describe("deleting a household", () => {
  it("removes everything it owns", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(owner);
    const medicationId = data(await healthActions.saveHealthItem(id, medication(milo))).id;
    data(await healthActions.giveMedication(id, { medicationId }));
    for (const item of [vaccination(milo), visit(milo)]) data(await healthActions.saveHealthItem(id, item));
    data(await healthActions.saveHealthItem(id, { kind: "record", petId: milo, type: "ALLERGY", date: today(), title: "Chicken", details: "" }));
    data(await healthActions.saveHealthItem(id, { kind: "weight", petId: milo, measuredOn: today(), weight: "12.4", unit: "kg" }));
    data(await reminderActions.saveReminder(id, reminder()));
    const food = { name: "Kibble", brand: "", kind: "DRY", stock: "2", stockUnit: "kg", lowAt: "", kcal: "", notes: "" } as const;
    const foodId = data(await nutritionActions.saveFood(id, food)).id;
    const meals = { subject: `pet:${milo}`, foodId, portion: "100", portionUnit: "g", portionLabel: "", times: "07:30", notes: "", active: true } as const;
    const planId = data(await nutritionActions.savePlan(id, meals)).id;
    data(await nutritionActions.logMeal(id, { planId, time: "07:30" }));
    data(await expenseActions.saveExpense(id, { date: today(), category: "FOOD", amount: "100", description: "Kibble", subject: "" }));
    data(await activityActions.saveActivity(id, { subject: `pet:${milo}`, type: "WALK", date: today(), time: "", minutes: "30", distance: "", notes: "" }));
    const tank = data(await habitatActions.saveHabitat(id, { name: "Tank", type: "AQUARIUM", size: "", residents: [`pet:${milo}`], notes: "" })).id;
    data(await habitatActions.saveHabitatLog(id, { kind: "MAINTENANCE", habitatId: tank, maintenance: { date: today(), task: "FILTER", notes: "" } }));
    data(await vetActions.saveVet(id, { name: "Dr. Patel", clinic: "", phone: "", emergencyPhone: "", email: "", address: "", website: "", hours: "", emergency: false, notes: "" }));
    data(await paperActions.savePaper(id, { kind: "TRAVEL", paper: { petId: milo, travelType: "PASSPORT", reference: "", issuer: "", startsOn: "", endsOn: "", notes: "" } }));
    data(await identityActions.saveFoundPage(id, { petId: milo, page: { enabled: true, contactName: "Claire", contactPhone: "123", message: "", medicalNote: "", showBreed: false, showMicrochip: false } }));
    data(await householdActions.deleteHousehold(id, { confirmName: "The Millers" }));

    // Every collection with a householdId, except the audit log, which keeps the history.
    for (const model of Object.values(mongoose.models)) {
      if (!model.schema.path("householdId") || model === AuditLogModel) continue;
      expect(await model.countDocuments({ householdId: id }), model.modelName).toBe(0);
    }
  });
});
