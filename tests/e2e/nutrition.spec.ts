import type { Page } from "@playwright/test";
import { expect, field, fill, newDevice, test } from "./fixtures";

const dialog = (page: Page) => page.getByRole("dialog");

async function addPet(page: Page, home: string, name: string) {
  await page.goto(`${home}/pets/new`);
  await fill(field(page, "Name"), name);
  await page.getByRole("button", { name: "Add pet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}

test("a meal logged once can't be logged again, and comes off the stock", async ({ page, home }) => {
  await addPet(page, home, "Milo");
  await page.goto(`${home}/nutrition`);
  await page.getByRole("button", { name: "Add food" }).click();
  await fill(field(page, "Food"), "Orijen Six Fish");
  await fill(field(page, "Amount left"), "2");
  await fill(field(page, "Calories"), "380");
  await dialog(page).getByRole("button", { name: "Add food" }).click();
  await expect(dialog(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Add feeding plan" }).click();
  await field(page, "Food").selectOption({ label: "Orijen Six Fish" });
  await fill(field(page, "Each meal"), "150");
  await fill(field(page, "In your words"), "1.5 cups");
  await fill(field(page, "Meal times"), "07:30, 18:00");
  await dialog(page).getByRole("button", { name: "Add plan" }).click();
  await expect(dialog(page)).toHaveCount(0);

  const plans = page.getByRole("list", { name: "Feeding plans" });
  await expect(plans.getByText("1,140 kcal/day")).toBeVisible();
  const inventory = page.getByRole("list", { name: "Food inventory" });
  await expect(inventory.getByText("2 kg left (about 6 days)")).toBeVisible();
  await expect(inventory.getByText("Reorder soon")).toBeVisible();

  // A second phone has the page open from before the meal was logged.
  const other = await newDevice(page.context().browser()!);
  await other.context().addCookies(await page.context().cookies());
  await other.goto(`${home}/nutrition`);

  const meals = page.getByRole("list", { name: "Today's meals" });
  await meals.getByRole("button", { name: "Log Milo's 07:30 meal" }).click();
  await expect(meals.getByText(/Fed by Claire Miller/)).toBeVisible();
  await expect(inventory.getByText("1.85 kg left (about 6 days)")).toBeVisible();

  await other.getByRole("list", { name: "Today's meals" }).getByRole("button", { name: "Log Milo's 07:30 meal" }).click();
  await expect(other.getByRole("alert").filter({ hasText: "Claire Miller has already logged this meal." })).toBeVisible();
  await other.context().close();

  await page.reload();
  await expect(page.getByRole("list", { name: "Food inventory" }).getByText("1.85 kg left (about 6 days)")).toBeVisible();
  await page.getByRole("button", { name: "Restock Orijen Six Fish" }).click();
  await fill(field(page, "Amount bought"), "11.4");
  await dialog(page).getByRole("button", { name: "Add to stock" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText("13.25 kg left (about 44 days)")).toBeVisible();
});

test("look up whether a food is safe", async ({ page, home }) => {
  await page.goto(`${home}/knowledge`);
  await fill(field(page, "Food"), "raisin");
  const foods = page.getByRole("list", { name: "Foods" });
  await expect(foods.getByRole("heading", { name: "Grapes and raisins" })).toBeVisible();
  await field(page, "Animal").selectOption("dog");
  await expect(foods.getByText("Can damage the kidneys.")).toBeVisible();
  await expect(foods.getByRole("link", { name: /People Foods to Avoid Feeding Your Pets/ })).toHaveAttribute("href", /aspca\.org/);
  await fill(field(page, "Food"), "timothy");
  await expect(page.getByText("No entry for that. It doesn't mean it is safe: ask your vet.")).toBeVisible();
});
