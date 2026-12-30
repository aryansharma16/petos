import type { Page } from "@playwright/test";
import { expect, field, fill, newDevice, test } from "./fixtures";

const dialog = (page: Page) => page.getByRole("dialog");

async function addPet(page: Page, home: string, name: string) {
  await page.goto(`${home}/pets/new`);
  await fill(field(page, "Name"), name);
  await page.getByRole("button", { name: "Add pet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
}

test("a vet's number can be called from the directory", async ({ page, home }) => {
  await page.goto(`${home}/vets`);
  await page.getByRole("button", { name: "Add vet" }).click();
  await fill(field(page, "Vet or clinic"), "Dr. Sarah Patel");
  await fill(field(page, "Phone"), "+91 98765 43210");
  await dialog(page).getByRole("checkbox", { name: "Open around the clock for emergencies" }).check();
  await dialog(page).getByRole("button", { name: "Add vet" }).click();
  await expect(dialog(page)).toHaveCount(0);

  const vets = page.getByRole("list", { name: "Vets" });
  await expect(vets.getByText("24-hour emergency")).toBeVisible();
  await expect(vets.getByRole("link", { name: "+91 98765 43210" })).toHaveAttribute("href", "tel:+919876543210");
});

test("insurance ending soon is flagged", async ({ page, home }) => {
  await addPet(page, home, "Milo");
  await page.goto(`${home}/papers`);
  await page.getByRole("button", { name: "Add insurance" }).click();
  await fill(field(page, "Insurer"), "Bajaj Allianz");
  await fill(field(page, "Policy number"), "P-12345");
  const soon = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
  await fill(field(page, "Ends"), soon);
  await fill(field(page, "Premium (INR)"), "6000");
  await dialog(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);

  const policies = page.getByRole("list", { name: "Insurance policies" });
  await expect(policies.getByText("Expiring soon")).toBeVisible();
  await expect(policies.getByText("₹6,000.00 a year")).toBeVisible();
  await expect(page.getByText("1 paper has expired or ends within 30 days.")).toBeVisible();
});

test("a scanned QR code shows a stranger only what the owner chose", async ({ page, home, browser }) => {
  await addPet(page, home, "Milo");
  await page.getByRole("button", { name: "Set up found page" }).click();
  await fill(field(page, "Who to contact"), "Claire");
  await fill(field(page, "Phone for the finder"), "+91 98765 43210");
  await fill(field(page, "Message to the finder"), "Friendly, scared of cars");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toHaveCount(0);

  await expect(page.getByRole("img", { name: "QR code for Milo's found page" })).toBeVisible();
  const link = (await page.locator("output").filter({ hasText: "/found/" }).textContent())!;

  const stranger = await newDevice(browser);
  await stranger.goto(link);
  await expect(stranger.getByRole("heading", { level: 1, name: "Milo" })).toBeVisible();
  await expect(stranger.getByText("Friendly, scared of cars")).toBeVisible();
  await expect(stranger.getByRole("link", { name: "Call +91 98765 43210" })).toBeVisible();
  await expect(stranger.getByText("The Millers")).toHaveCount(0);

  await page.getByRole("button", { name: "New link" }).click();
  await dialog(page).getByRole("button", { name: "Make new link" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await stranger.reload();
  await expect(stranger.getByRole("heading", { name: "This page isn't available" })).toBeVisible();
  await stranger.context().close();
});
