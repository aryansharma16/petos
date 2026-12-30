import type { Page } from "@playwright/test";
import { expect, field, fill, test } from "./fixtures";

/** Today on this machine, which is also the household's timezone: onboarding takes it from the browser. */
const day = (offset = 0) => new Intl.DateTimeFormat("en-CA").format(new Date(Date.now() + offset * 86_400_000));

async function addPet(page: Page, home: string, name: string) {
  await page.goto(`${home}/pets/new`);
  await fill(field(page, "Name"), name);
  await page.getByRole("button", { name: "Add pet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
  return new URL(page.url()).pathname;
}

const dialog = (page: Page) => page.getByRole("dialog");

test("a vaccination due soon becomes a reminder until the booster is recorded", async ({ page, home }) => {
  await addPet(page, home, "Milo");
  await page.goto(`${home}/health`);
  await page.getByRole("button", { name: "Add vaccination" }).first().click();
  await fill(field(page, "Vaccine"), "Rabies");
  await fill(field(page, "Given on"), day(-355));
  await fill(field(page, "Next dose due"), day(10));
  await fill(field(page, "Clinic"), "Oakwood Veterinary Clinic");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toHaveCount(0);

  const vaccinations = page.getByRole("list", { name: "Vaccinations" });
  await expect(vaccinations.getByText("Rabies")).toBeVisible();
  await expect(vaccinations.getByText("Due soon")).toBeVisible();

  await page.goto(`${home}/reminders`);
  const next7 = page.getByRole("list", { name: "Later" }).or(page.getByRole("list", { name: "Next 7 days" }));
  await expect(next7.getByText("Rabies booster")).toBeVisible();
  await page.getByRole("button", { name: "Record dose" }).click();
  await expect(field(page, "Vaccine")).toHaveValue("Rabies");
  await fill(field(page, "Next dose due"), day(365));
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Nothing due" })).toBeVisible();
});

test("record a medication dose, a reminder and weights", async ({ page, home }) => {
  const milo = await addPet(page, home, "Milo");
  await page.goto(`${home}/health`);
  await page.getByRole("button", { name: "Add medication" }).click();
  await fill(field(page, "Medication"), "Dasuquin");
  await field(page, "How often").selectOption("ONCE_DAILY");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toHaveCount(0);
  const medications = page.getByRole("list", { name: "Medications" });
  await expect(medications.getByText("0 of 1 given today")).toBeVisible();
  await medications.getByRole("button", { name: "Mark Dasuquin as given" }).click();
  await expect(medications.getByText(/1 of 1 given today/)).toBeVisible();
  await expect(medications.getByText(/by Claire Miller/)).toBeVisible();

  // A weekly reminder moves on by a week when done.
  await page.goto(`${home}/reminders`);
  await page.getByRole("button", { name: "Add reminder" }).click();
  await fill(field(page, "What needs doing"), "Clean the bowl");
  await field(page, "Repeat").selectOption("WEEKLY");
  await dialog(page).getByRole("button", { name: "Add reminder" }).click();
  await expect(dialog(page)).toHaveCount(0);
  const todayList = page.getByRole("list", { name: "Today" });
  await expect(todayList.getByText("Clean the bowl")).toBeVisible();
  await todayList.getByRole("button", { name: "Mark Clean the bowl as done" }).click();
  await expect(page.getByRole("list", { name: "Next 7 days" }).getByText("Clean the bowl")).toBeVisible();
  await expect(page.getByRole("list", { name: "Done recently" }).getByText("Clean the bowl")).toBeVisible();

  // Two weights draw a chart on the pet's profile.
  await page.goto(`${home}/health?pet=${milo.split("/").at(-1)}`);
  for (const [date, weight] of [[day(-30), "12.1"], [day(), "12.6"]]) {
    await page.getByRole("button", { name: "Add weight" }).click();
    await fill(field(page, "Measured on"), date);
    await fill(field(page, "Weight"), weight);
    await dialog(page).getByRole("button", { name: "Save" }).click();
    await expect(dialog(page)).toHaveCount(0);
  }
  await page.goto(milo);
  await expect(page.getByText(/12\.6 kg on/)).toBeVisible();
  await expect(page.getByRole("img", { name: /Weight from 12\.1 kg/ })).toBeVisible();
});
