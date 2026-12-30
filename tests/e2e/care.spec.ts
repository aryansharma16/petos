import type { Page } from "@playwright/test";
import { expect, field, fill, test } from "./fixtures";

const dialog = (page: Page) => page.getByRole("dialog");

async function addPet(page: Page, home: string, name: string) {
  await page.goto(`${home}/pets/new`);
  await fill(field(page, "Name"), name);
  await page.getByRole("button", { name: "Add pet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}

test("expenses add up by month and category", async ({ page, home }) => {
  await addPet(page, home, "Milo");
  await page.goto(`${home}/expenses`);
  await expect(page.getByText("Nothing recorded for")).toBeVisible();

  for (const [description, amount, category] of [["Kibble", "1,500", "Food"], ["Grooming session", "500.50", "Grooming"]]) {
    await page.getByRole("button", { name: "Add expense" }).click();
    await fill(field(page, "What for"), description);
    await fill(field(page, "Amount (INR)"), amount);
    await field(page, "Category").selectOption({ label: category });
    await dialog(page).getByRole("button", { name: "Add expense" }).click();
    await expect(dialog(page)).toHaveCount(0);
  }

  const summary = page.getByRole("region", { name: "Spending summary" });
  await expect(summary.getByText("₹2,000.50")).toBeVisible();
  await expect(page.getByRole("list", { name: "By category" }).getByText("75%")).toBeVisible();

  await page.getByRole("list", { name: "Expenses" }).getByRole("button", { name: "Delete Kibble" }).click();
  await dialog(page).getByRole("button", { name: "Delete" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(summary.getByText("₹500.50").first()).toBeVisible();

  await page.getByRole("link", { name: "Earlier" }).click();
  await expect(page.getByText(/Nothing recorded for/)).toBeVisible();
});

test("a walk shows in the log and the week's summary", async ({ page, home }) => {
  await addPet(page, home, "Milo");
  await page.goto(`${home}/activities`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await fill(field(page, "Minutes"), "45");
  await fill(field(page, "Distance in km"), "2.5");
  await dialog(page).getByRole("button", { name: "Log activity" }).click();
  await expect(dialog(page)).toHaveCount(0);

  await expect(page.getByText("45 min • 2.5 km • by Claire Miller")).toBeVisible();
  await expect(page.getByRole("list", { name: "The last 7 days" }).getByText("1 activity")).toBeVisible();
});

test("a tank keeps its residents, readings and maintenance", async ({ page, home }) => {
  await addPet(page, home, "Nemo");
  await page.goto(`${home}/habitats`);
  await page.getByRole("button", { name: "Add habitat" }).click();
  await fill(field(page, "Name"), "Living room tank");
  await fill(field(page, "Size"), "120 litres");
  await dialog(page).getByRole("checkbox", { name: "Nemo" }).check();
  await dialog(page).getByRole("button", { name: "Add habitat" }).click();
  await expect(dialog(page)).toHaveCount(0);

  const tank = page.getByRole("list", { name: "Habitats" }).getByRole("listitem").filter({ hasText: "Living room tank" }).first();
  await expect(tank.getByText("Aquarium • 120 litres")).toBeVisible();

  await page.getByRole("button", { name: "Record readings for Living room tank" }).click();
  await fill(field(page, "Temperature (°C)"), "25.5");
  await fill(field(page, "pH"), "7.2");
  await dialog(page).getByRole("button", { name: "Save readings" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(tank.getByText("Temperature 25.5 °C • pH 7.2").first()).toBeVisible();

  await page.getByRole("button", { name: "Log maintenance for Living room tank" }).click();
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(tank.getByText("Water change").first()).toBeVisible();
});

test("the overview shows the household's real pets and meals", async ({ page, home }) => {
  await page.goto(`${home}/overview`);
  await expect(page.getByRole("heading", { name: "Welcome to The Millers" })).toBeVisible();
  await addPet(page, home, "Milo");
  await page.goto(`${home}/overview`);
  await expect(page.getByRole("list", { name: "Your pets" }).getByText("Milo")).toBeVisible();
  await expect(page.getByText("No feeding plans yet.")).toBeVisible();
  await expect(page.getByText("Nothing due this week.")).toBeVisible();
});
