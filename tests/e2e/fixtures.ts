import { randomUUID } from "node:crypto";
import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { BASE_URL } from "./config";

export const PASSWORD = "correct horse battery";

/** Each browser gets its own address, so tests don't use up each other's rate limits. */
export const randomIp = () => Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join(".");

export const test = base.extend<{ user: { name: string; email: string } }>({
  extraHTTPHeaders: async ({}, provide) => provide({ "x-forwarded-for": randomIp() }),
  /** A new account, already logged in. */
  user: async ({ page }, provide) => {
    const user = { name: "Claire Miller", email: `${randomUUID()}@example.com` };
    const response = await page.request.post("/api/auth/sign-up/email", {
      headers: { origin: BASE_URL },
      data: { ...user, password: PASSWORD },
    });
    expect(response.ok()).toBe(true);
    await provide(user);
  },
});

/** Next.js keeps recent pages hidden in the document, so look only at visible fields. */
export const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

/** Waits until React controls the field; before that, typed text can be replaced. */
export async function fill(locator: Locator, value: string) {
  await expect
    .poll(() => locator.evaluate((element) => Object.keys(element).some((key) => key.startsWith("__reactProps"))))
    .toBe(true);
  await locator.fill(value);
}

export async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await fill(field(page, "Email"), email);
  await fill(field(page, "Password"), password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export { expect };
