import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, dateIn } from "@/lib/dates";
import * as householdActions from "@/modules/households/actions";
import { HouseholdMemberModel, HouseholdModel, InvitationModel } from "@/modules/households/models";
import * as households from "@/modules/households/service";
import * as identityActions from "@/modules/identity/actions";
import { FoundPageModel } from "@/modules/identity/models";
import { getFoundPage, publicFoundPage } from "@/modules/identity/service";
import * as paperActions from "@/modules/papers/actions";
import { PaperModel } from "@/modules/papers/models";
import { loadPapers } from "@/modules/papers/service";
import * as petActions from "@/modules/pets/actions";
import { PetGroupModel, PetModel } from "@/modules/pets/models";
import * as vetActions from "@/modules/vets/actions";
import { VetModel } from "@/modules/vets/models";
import { listVets } from "@/modules/vets/service";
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

async function addPet(by: Person, householdId: string, name: string, changes: object = {}) {
  actAs(by);
  const pet = { name, species: "dog", breed: "Beagle", sex: "UNKNOWN", neutered: "UNKNOWN", birthDate: "", birthDateApproximate: false, microchip: "985112345678903", acquiredOn: "", acquiredFrom: "", notes: "Secret notes", attributes: {}, ...changes } as const;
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

const vet = (changes: object = {}) =>
  ({ name: "Dr. Patel", clinic: "Oakwood", phone: "+91 98765 43210", emergencyPhone: "", email: "", address: "", website: "", hours: "", emergency: false, notes: "", ...changes }) as const;
const insurance = (petId: string, changes: object = {}) =>
  ({ kind: "INSURANCE", paper: { petId, provider: "Bajaj Allianz", plan: "", reference: "P-1", startsOn: "", endsOn: addDays(today(), 10), premium: "6,000", premiumEvery: "YEAR", phone: "", notes: "", ...changes } }) as const;
const travel = (petId: string, changes: object = {}) =>
  ({ kind: "TRAVEL", paper: { petId, travelType: "PASSPORT", reference: "", issuer: "", startsOn: "", endsOn: "", notes: "", ...changes } }) as const;
const found = (changes: object = {}) =>
  ({ enabled: true, contactName: "Claire", contactPhone: "+91 98765 43210", message: "Friendly", medicalNote: "", showBreed: false, showMicrochip: false, ...changes }) as const;

beforeAll(async () => {
  await connectDb();
  await Promise.all(
    [HouseholdModel, HouseholdMemberModel, InvitationModel, PetModel, PetGroupModel, AuditLogModel, VetModel, PaperModel, FoundPageModel].map((model) => model.init()),
  );
});
beforeEach(() => actAs());

describe("vet directory", () => {
  it("is shared by the household and changed by people who edit health", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    data(await vetActions.saveVet(id, vet()));
    data(await vetActions.saveVet(id, vet({ name: "City Emergency", emergency: true })));
    expect((await listVets(await contextOf(owner, id))).map((v) => v.name)).toEqual(["City Emergency", "Dr. Patel"]);

    const caregiver = await join(owner, id, "CAREGIVER");
    expect((await listVets(await contextOf(caregiver, id))).length).toBe(2);
    actAs(caregiver);
    expect(await vetActions.saveVet(id, vet())).toEqual(NO_PERMISSION);
  });

  it("refuses links that aren't web addresses", async () => {
    const { owner, id } = await newHousehold();
    actAs(owner);
    expect(await vetActions.saveVet(id, vet({ website: "javascript:alert(1)" }))).toMatchObject({ ok: false });
    expect(await vetActions.saveVet(id, vet({ phone: "call me" }))).toMatchObject({ ok: false });
  });
});

describe("insurance and travel papers", () => {
  it("lists expiring papers first and hides papers of pets someone doesn't see", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const luna = await addPet(owner, id, "Luna");
    actAs(owner);
    data(await paperActions.savePaper(id, travel(milo)));
    data(await paperActions.savePaper(id, insurance(milo)));
    data(await paperActions.savePaper(id, insurance(luna, { endsOn: addDays(today(), -1) })));

    const all = await loadPapers(await contextOf(owner, id));
    expect(all.papers.map((p) => [p.petName, p.status])).toEqual([["Luna", "EXPIRED"], ["Milo", "EXPIRING"], ["Milo", "NO_END"]]);
    expect(all.papers[1]).toMatchObject({ premiumMinor: 600000, premiumEvery: "YEAR" });

    const viewer = await join(owner, id, "VIEWER", [milo]);
    const seen = await loadPapers(await contextOf(viewer, id));
    expect(seen.papers.every((p) => p.petName === "Milo")).toBe(true);
    expect(seen.papers.find((p) => p.kind === "INSURANCE")?.premiumMinor).toBeNull();
    actAs(viewer);
    expect(await paperActions.savePaper(id, travel(milo))).toEqual(NO_PERMISSION);
  });

  it("refuses an end before the start, and another household's pet", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const other = await newHousehold();
    const rex = await addPet(other.owner, other.id, "Rex");
    actAs(owner);
    expect(await paperActions.savePaper(id, travel(milo, { startsOn: today(), endsOn: addDays(today(), -5) }))).toMatchObject({ ok: false });
    expect(await paperActions.savePaper(id, travel(rex))).toMatchObject({ ok: false });
  });
});

describe("found page", () => {
  it("shows a finder only what the owner chose, and stops when turned off or relinked", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(owner);
    data(await identityActions.saveFoundPage(id, { petId: milo, page: found() }));
    const { token } = (await getFoundPage(await contextOf(owner, id), milo))!;

    expect(await publicFoundPage(token)).toEqual({
      name: "Milo", species: "Dog", breed: null, microchip: null, message: "Friendly", medicalNote: "", contactName: "Claire", contactPhone: "+91 98765 43210",
    });
    data(await identityActions.saveFoundPage(id, { petId: milo, page: found({ showBreed: true, showMicrochip: true }) }));
    expect(await publicFoundPage(token)).toMatchObject({ breed: "Beagle", microchip: "985112345678903" });
    expect(JSON.stringify(await publicFoundPage(token))).not.toContain("Secret notes");

    data(await identityActions.newFoundLink(id, { petId: milo }));
    expect(await publicFoundPage(token)).toBeNull();
    const fresh = (await getFoundPage(await contextOf(owner, id), milo))!.token;
    expect(await publicFoundPage(fresh)).not.toBeNull();

    data(await identityActions.saveFoundPage(id, { petId: milo, page: found({ enabled: false }) }));
    expect(await publicFoundPage(fresh)).toBeNull();
  });

  it("shows nothing for archived pets, and needs a contact to turn on", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    actAs(owner);
    expect(await identityActions.saveFoundPage(id, { petId: milo, page: found({ contactPhone: "" }) })).toMatchObject({ ok: false });
    data(await identityActions.saveFoundPage(id, { petId: milo, page: found() }));
    const { token } = (await getFoundPage(await contextOf(owner, id), milo))!;
    data(await petActions.archivePet(id, { petId: milo, reason: "REHOMED" }));
    expect(await publicFoundPage(token)).toBeNull();
    expect(await publicFoundPage("not-a-token")).toBeNull();
  });

  it("can't be set up by caregivers", async () => {
    const { owner, id } = await newHousehold();
    const milo = await addPet(owner, id, "Milo");
    const caregiver = await join(owner, id, "CAREGIVER", [milo]);
    actAs(caregiver);
    expect(await identityActions.saveFoundPage(id, { petId: milo, page: found() })).toEqual(NO_PERMISSION);
  });
});
