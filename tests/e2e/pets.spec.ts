import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { BASE_URL } from "./config";
import { expect, field, fill, newDevice, PASSWORD, test } from "./fixtures";

const heading = (name: string) => ({ level: 1, name, exact: true }) as const;
const cards = (page: Page) => page.getByRole("list", { name: "Pets" }).getByRole("link");

async function addPet(page: Page, home: string, name: string, species = "dog") {
  await page.goto(`${home}/pets/new`);
  await fill(field(page, "Name"), name);
  await field(page, "Species").selectOption(species);
  await page.getByRole("button", { name: "Add pet", exact: true }).click();
  await expect(page.getByRole("heading", heading(name))).toBeVisible();
  return new URL(page.url()).pathname;
}

test("add a dog, edit it, archive and restore it, then delete it", async ({ page, home }) => {
  await page.goto(`${home}/pets`);
  await expect(page.getByRole("heading", { name: "No pets yet" })).toBeVisible();
  await page.getByRole("link", { name: "Add pet", exact: true }).click();

  await fill(field(page, "Name"), "Milo");
  await fill(field(page, "Breed"), "Golden Retriever");
  await field(page, "Sex").selectOption("MALE");
  await field(page, "Neutered or spayed").selectOption("YES");
  await fill(field(page, "Birthday"), "2023-08-12");
  await fill(field(page, "Coat and colour"), "Light golden");
  await field(page, "Size").selectOption("LARGE");
  await page.getByRole("button", { name: "Add pet", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`${home}/pets/[0-9a-f]{24}$`));
  await expect(page.getByRole("heading", heading("Milo"))).toBeVisible();
  await expect(page.getByText("Dog • Golden Retriever • Male (neutered)")).toBeVisible();
  await expect(page.getByText("Light golden")).toBeVisible();
  await expect(page.getByText("Large", { exact: true }).filter({ visible: true })).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await fill(field(page, "Name"), "Milo Jr");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", heading("Milo Jr"))).toBeVisible();

  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Passed away", { exact: true })).toBeVisible();

  // Archived pets leave the everyday list until asked for.
  await page.goto(`${home}/pets`);
  await expect(page.getByText("Nothing matches")).toBeVisible();
  await page.getByLabel("Show archived (1)").check();
  await cards(page).filter({ hasText: "Milo Jr" }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("button", { name: "Archive" })).toBeVisible();
  await expect(page.getByText("Passed away", { exact: true }).filter({ visible: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(`${home}/pets`);
  await expect(page.getByRole("heading", { name: "No pets yet" })).toBeVisible();
});

test("a school of fish is one group with a count, and the list filters by species and name", async ({ page, home }) => {
  await page.goto(`${home}/groups/new`);
  await fill(field(page, "Group name"), "Tetra Reef");
  await fill(field(page, "Species or variety"), "Neon tetra");
  await fill(field(page, "How many"), "12");
  await field(page, "Water").selectOption("FRESH");
  await page.getByRole("button", { name: "Add group" }).click();
  await expect(page.getByRole("heading", heading("Tetra Reef"))).toBeVisible();
  await expect(page.getByText("Group • 12")).toBeVisible();
  await expect(page.getByText("Freshwater", { exact: true }).filter({ visible: true })).toBeVisible();

  await addPet(page, home, "Rex");
  await page.goto(`${home}/pets`);
  await expect(cards(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Fish (1)" }).click();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText("Tetra Reef");
  await page.getByRole("button", { name: "All (2)" }).click();
  await page.getByRole("searchbox").fill("rex");
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText("Rex");
});

test("a pet sitter sees only the pets chosen for them", async ({ page, home, browser }) => {
  await addPet(page, home, "Milo");
  const luna = await addPet(page, home, "Luna", "cat");

  const email = `${randomUUID()}@example.com`;
  await page.goto(`${home}/members`);
  await page.getByRole("button", { name: "Invite" }).click();
  const dialog = page.getByRole("dialog");
  await fill(dialog.getByLabel("Their email"), email);
  await dialog.getByLabel("Role").selectOption("CAREGIVER");
  await dialog.getByLabel("Only the ones I choose").check();
  await dialog.getByRole("button", { name: "Create link" }).click();
  await expect(dialog.getByText("Choose at least one pet or group")).toBeVisible();
  await dialog.getByLabel("Milo", { exact: true }).check();
  await dialog.getByRole("button", { name: "Create link" }).click();
  const link = (await dialog.getByRole("status").textContent())!;
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Will see only: Milo")).toBeVisible();

  const sitter = await newDevice(browser);
  const signUp = await sitter.request.post("/api/auth/sign-up/email", {
    headers: { origin: BASE_URL },
    data: { name: "Sam Sitter", email, password: PASSWORD },
  });
  expect(signUp.ok()).toBe(true);
  await sitter.goto(link);
  await sitter.getByRole("button", { name: "Join household" }).click();
  await expect(sitter).toHaveURL(`${home}/overview`);

  await sitter.goto(`${home}/pets`);
  await expect(cards(sitter)).toHaveCount(1);
  await expect(cards(sitter)).toContainText("Milo");
  await expect(sitter.getByRole("link", { name: "Add pet" })).toHaveCount(0);
  await cards(sitter).click();
  await expect(sitter.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await sitter.goto(luna);
  await expect(sitter.getByRole("heading", heading("Page not found"))).toBeVisible();
  await sitter.goto(`${home}/pets/new`);
  await expect(sitter.getByRole("heading", heading("Page not found"))).toBeVisible();

  await page.goto(`${home}/members`);
  await expect(page.getByRole("listitem").filter({ hasText: "Sam Sitter" }).getByText("Sees only: Milo")).toBeVisible();
  await sitter.context().close();
});
