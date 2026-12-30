import type { Browser, Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { expect, logIn, newDevice, test } from "./fixtures";

const heading = (name: string) => ({ level: 1, name, exact: true }) as const;

async function adminPage(browser: Browser) {
  const page = await newDevice(browser);
  await logIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.getByRole("heading", heading("Overview"))).toBeVisible();
  return page;
}

const ADMIN_PAGES: [string, string][] = [
  ["/admin", "Platform administration"],
  ["/admin/users", "Users"],
  ["/admin/password-requests", "Password requests"],
  ["/admin/households", "Households"],
  ["/admin/modules", "Modules"],
  ["/admin/flags", "Feature flags"],
  ["/admin/roles", "Roles & permissions"],
  ["/admin/developers", "Developer access"],
  ["/admin/themes", "Themes"],
  ["/admin/audit", "Audit log"],
  ["/admin/settings", "Settings"],
];

test("every admin page loads cleanly, without sideways scrolling", async ({ browser }) => {
  const admin = await adminPage(browser);
  const errors: string[] = [];
  admin.on("pageerror", (error) => errors.push(error.message));
  admin.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  for (const [path, title] of ADMIN_PAGES) {
    await admin.goto(path);
    await expect(admin.getByRole("heading", heading(title))).toBeVisible();
    expect(await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
  await admin.context().close();
});

test("the admin menu fits the screen", async ({ browser }, info) => {
  const admin = await adminPage(browser);
  await admin.goto("/admin");
  if (info.project.name === "phone") {
    await admin.getByRole("button", { name: /Admin menu/ }).click();
    await admin.getByRole("dialog").getByRole("link", { name: "Audit log" }).click();
    await expect(admin.getByRole("dialog")).toBeHidden();
  } else {
    await admin.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: "Audit log" }).click();
  }
  await expect(admin.getByRole("heading", heading("Audit log"))).toBeVisible();
  await admin.context().close();
});

/** Settings are shared by every test, so the tests that change them run on one screen size only. */
test.describe("changes", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "changes shared settings"));

  const moduleCard = (page: Page, label: string) =>
    page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: label, exact: true }) });

  async function setState(admin: Page, label: string, state: string) {
    await admin.goto("/admin/modules");
    const card = moduleCard(admin, label);
    // Saving is only possible after a change.
    if ((await card.getByLabel("State").inputValue()) === state) return;
    await card.getByLabel("State").selectOption(state);
    await card.getByRole("button", { name: "Save" }).click();
    await expect(card.getByText("Saved.")).toBeVisible();
  }

  // Both use Documents, which no other test opens; one after the other, so they don't race.
  test.describe("module states", () => {
    test.describe.configure({ mode: "serial" });

    test("turning a module off removes its menu item and its page", async ({ page, home, browser }) => {
      const admin = await adminPage(browser);
      const documents = `${home}/documents`;
      await admin.goto("/admin/modules");
      const before = await moduleCard(admin, "Documents").getByLabel("State").inputValue();

      await setState(admin, "Documents", "ACTIVE");
      await page.goto(documents);
      await expect(page.getByRole("heading", heading("Documents"))).toBeVisible();

      await admin.goto("/admin/modules");
      const enabled = moduleCard(admin, "Documents").getByRole("switch", { name: "Documents enabled" });
      await enabled.click();
      await admin.getByRole("dialog").getByRole("button", { name: "Turn off" }).click();
      await expect(admin.getByRole("dialog")).toBeHidden();
      await expect(enabled).toHaveAttribute("aria-checked", "false");

      await page.goto(documents);
      await expect(page.getByRole("heading", heading("Page not found"))).toBeVisible();
      await page.goto(`${home}/overview`);
      await expect(page.getByRole("heading", heading("Overview"))).toBeVisible();
      await expect(page.getByRole("link", { name: "Documents" })).toHaveCount(0);

      await setState(admin, "Documents", before);
      await admin.context().close();
    });

    test("maintenance shows a notice instead of the page", async ({ page, home, browser }) => {
      const admin = await adminPage(browser);
      await admin.goto("/admin/modules");
      const before = await moduleCard(admin, "Documents").getByLabel("State").inputValue();
      await setState(admin, "Documents", "MAINTENANCE");
      await page.goto(`${home}/documents`);
      await expect(page.getByRole("heading", { name: "Documents is under maintenance" })).toBeVisible();
      await setState(admin, "Documents", before);
      await admin.context().close();
    });
  });

  test("a suspended person is logged out at once", async ({ page, user, home, browser }) => {
    const admin = await adminPage(browser);
    await admin.goto(`/admin/users?q=${encodeURIComponent(user.email)}`);
    const row = admin.getByRole("listitem").filter({ hasText: user.email });
    await row.getByRole("button", { name: "Suspend" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Suspend" }).click();
    await expect(row.getByText("Suspended")).toBeVisible();

    await page.goto(`${home}/overview`);
    await expect(page).toHaveURL(/\/login/);
    await admin.context().close();
  });
});
