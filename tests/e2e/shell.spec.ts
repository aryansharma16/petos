import type { Page } from "@playwright/test";
import { expect, fill, test } from "./fixtures";

// Every test here starts logged in, with a household.
test.beforeEach(async ({ home }) => void home);

const css = (page: Page, name: string) =>
  page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

const householdPages = ["/overview", "/members", "/settings"];
const otherPages = ["/account", "/account/appearance", "/change-password", "/onboarding", "/invite/unknown"];

test("pages load cleanly without sideways scrolling, in light and dark", async ({ page, home }) => {
  const pages = [...householdPages.map((path) => home + path), ...otherPages];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const path of pages) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
      expect(await css(page, "--background")).toBe(colorScheme === "dark" ? "#111412" : "#f8faf6");
    }
  }
  expect(errors).toEqual([]);
});

test("shows the navigation that fits the screen", async ({ page, home }, info) => {
  await page.goto(`${home}/overview`);
  const phone = info.project.name === "phone";
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible({ visible: phone });
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible({ visible: !phone });

  if (phone) {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Family Members" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  } else {
    await page.getByRole("link", { name: "Family Members" }).click();
  }
  await expect(page).toHaveURL(`${home}/members`);
  await expect(page.getByRole("heading", { level: 1, name: "Family members" })).toBeVisible();
});

test("modules still being built are hidden from ordinary users, menus and addresses alike", async ({ page, home }) => {
  await page.goto(`${home}/overview`);
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  // Gallery is unbuilt, and no test changes its state (the admin tests use Documents).
  await expect(page.getByRole("link", { name: "Gallery & Memories" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Admin panel" })).toHaveCount(0);
  await page.goto(`${home}/gallery`);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});

test("a custom color applies at once and is there before the first paint after reload", async ({ page }) => {
  await page.goto("/account/appearance");
  await fill(page.getByLabel("Primary color code"), "#123456");
  await expect.poll(() => css(page, "--primary")).toBe("#123456");

  await page.waitForResponse((response) => response.request().method() === "POST");

  // Record the color as the body first appears, before React runs.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      observer.disconnect();
      (window as unknown as { first: string }).first = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { first: string }).first)).toBe("#123456");

  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("radio", { name: "Ocean" }).click();
  await expect.poll(() => css(page, "--primary")).not.toBe("#123456");

  await page.getByRole("button", { name: "Reset to default" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "petos");
});

test("the color picker stays open while dragging, and its code follows", async ({ page }) => {
  await page.goto("/account/appearance");
  const picker = page.getByLabel("Primary color picker");
  const before = await picker.elementHandle();
  await fill(picker, "#205080");
  await expect(page.getByLabel("Primary color code")).toHaveValue("#205080");
  // A rebuilt input would close the browser's color popup.
  expect(await before!.evaluate((element) => element.isConnected)).toBe(true);
});

test("touch screens get targets of at least 44px", async ({ page, home }, info) => {
  test.skip(info.project.name === "desktop", "mouse layout");
  await page.goto(`${home}/overview`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const small = await page.locator("nav a:visible, nav button:visible, header a:visible, header button:visible").evaluateAll((elements) =>
    elements
      .map((element) => ({ name: element.textContent, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ name }) => name),
  );
  expect(small).toEqual([]);
});
