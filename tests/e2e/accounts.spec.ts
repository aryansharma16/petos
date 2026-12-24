import { randomUUID } from "node:crypto";
import type { Browser } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { expect, field, fill, logIn, PASSWORD, randomIp, test } from "./fixtures";

const heading = (name: string) => ({ level: 1, name, exact: true }) as const;

test("logged-out visitors are sent to log in, then on to where they were going", async ({ page }) => {
  await page.goto("/account/appearance");
  await expect(page).toHaveURL("/login?next=%2Faccount%2Fappearance");
  await page.getByRole("link", { name: "Create an account" }).click();

  const email = `${randomUUID()}@example.com`;
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
  await fill(field(page, "Name"), "David Miller");
  await fill(field(page, "Email"), email);
  await fill(field(page, "Password"), PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", heading("Overview"))).toBeVisible();

  await page.goto("/account");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/account/appearance");
  await fill(field(page, "Email"), email);
  await fill(field(page, "Password"), "wrong password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
  await fill(field(page, "Password"), PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", heading("Appearance"))).toBeVisible();
});

test("a fake session cookie opens nothing and doesn't loop", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "better-auth.session_token", value: "fake.token", url: baseURL! }]);
  await page.goto("/account");
  await expect(page.getByRole("heading", heading("Log in"))).toBeVisible();
});

test("unused auth endpoints are closed", async ({ page, user }) => {
  void user;
  for (const path of ["change-password", "update-user", "delete-user", "change-email"]) {
    expect((await page.request.post(`/api/auth/${path}`, { data: {} })).status(), path).toBe(404);
  }
});

test("ordinary users can't open the password requests page", async ({ page, user }) => {
  void user;
  await page.goto("/admin/password-requests");
  await expect(page.getByRole("heading", heading("Page not found"))).toBeVisible();
});

test("the theme follows the account to another device", async ({ page, user, browser }) => {
  await page.goto("/account/appearance");
  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  await fill(field(page, "Primary color code"), "#123456");
  await saved;

  const other = await newDevice(browser);
  await logIn(other, user.email, PASSWORD);
  await expect(other.getByRole("heading", heading("Overview"))).toBeVisible();
  await expect
    .poll(() => other.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()))
    .toBe("#123456");
  await other.context().close();
});

test("changing your name updates the page", async ({ page, user }) => {
  void user;
  await page.goto("/account");
  await fill(field(page, "Name"), "Claire M");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Name saved.")).toBeVisible();
  await page.reload();
  await expect(field(page, "Name")).toHaveValue("Claire M");
});

test("forgotten password, from request to a new password", async ({ page, user, browser }) => {
  // The person asks for help on a device where they aren't logged in.
  const visitor = await newDevice(browser);
  await visitor.goto("/forgot-password");
  await fill(field(visitor, "Email"), user.email);
  await visitor.getByRole("button", { name: "Send request" }).click();
  await expect(visitor.getByText("the administrator now has your request")).toBeVisible();

  const admin = await adminPage(browser);
  await admin.goto("/admin/password-requests");
  const row = admin.getByRole("listitem").filter({ hasText: user.email });
  await row.getByRole("button", { name: "Issue temporary password" }).click();
  const issue = admin.getByRole("button", { name: "Issue password" });
  await expect(issue).toBeDisabled();
  await admin.getByRole("checkbox").check();
  await issue.click();
  const temporary = (await admin.getByRole("dialog").getByRole("status").textContent())!;
  await admin.keyboard.press("Escape"); // It is shown once, so Escape must not lose it.
  await expect(admin.getByText(temporary)).toBeVisible();
  await admin.getByRole("button", { name: "I've saved it" }).click();
  await expect(row).toBeHidden();

  // Their old session is over, and the temporary password only leads to the change page.
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login/);
  await logIn(visitor, user.email, temporary);
  await expect(visitor.getByRole("heading", heading("Change password"))).toBeVisible();
  await visitor.goto("/h/demo/overview");
  await expect(visitor.getByRole("heading", heading("Change password"))).toBeVisible();

  await fill(field(visitor, "Temporary password"), temporary);
  await fill(field(visitor, "New password"), "my very own password");
  await fill(field(visitor, "Repeat new password"), "my very own password");
  await visitor.getByRole("button", { name: "Change password" }).click();
  await expect(visitor.getByText("Password changed.")).toBeVisible();
  await logIn(visitor, user.email, "my very own password");
  await expect(visitor.getByRole("heading", heading("Overview"))).toBeVisible();
  await Promise.all([visitor.context().close(), admin.context().close()]);
});

async function newDevice(browser: Browser) {
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  return context.newPage();
}

async function adminPage(browser: Browser) {
  const page = await newDevice(browser);
  await logIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.getByRole("heading", heading("Overview"))).toBeVisible();
  return page;
}
