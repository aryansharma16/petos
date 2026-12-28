import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { createHousehold, expect, field, fill, newDevice, PASSWORD, test } from "./fixtures";

const heading = (name: string) => ({ level: 1, name, exact: true }) as const;

/** Uses the Invite button and returns the link it shows. */
async function invite(page: Page, home: string, email: string, role: string) {
  await page.goto(`${home}/members`);
  await page.getByRole("button", { name: "Invite" }).click();
  const dialog = page.getByRole("dialog");
  await fill(dialog.getByLabel("Their email"), email);
  await dialog.getByLabel("Role").selectOption(role);
  await dialog.getByRole("button", { name: "Create link" }).click();
  const link = (await dialog.getByRole("status").textContent())!;
  await page.keyboard.press("Escape"); // It is shown once, so Escape must not lose it.
  await expect(dialog.getByText(link)).toBeVisible();
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: email })).toBeVisible();
  return link;
}

test("invite someone new, change their role, then remove them", async ({ page, home, browser }) => {
  const email = `${randomUUID()}@example.com`;
  const link = await invite(page, home, email, "MEMBER");

  // The guest has no account yet, and gets back to the invitation after registering.
  const guest = await newDevice(browser);
  await guest.goto(link);
  await expect(guest.getByRole("heading", heading("Join The Millers"))).toBeVisible();
  await expect(guest.getByText(email)).toHaveCount(0);
  await guest.getByRole("link", { name: "I already have an account" }).click();
  // The invitation page has its own "Create an account" button, so wait until it has been replaced.
  await expect(guest.getByRole("heading", heading("Log in"))).toBeVisible();
  await guest.getByRole("link", { name: "Create an account" }).click();
  await fill(field(guest, "Name"), "Sam Sitter");
  await fill(field(guest, "Email"), email);
  await fill(field(guest, "Password"), PASSWORD);
  await guest.getByRole("button", { name: "Create account" }).click();
  await guest.getByRole("button", { name: "Join household" }).click();
  await expect(guest).toHaveURL(`${home}/overview`);
  await guest.goto(link);
  await expect(guest.getByRole("heading", heading("This link doesn't work"))).toBeVisible();

  // Members see who is here, but can't manage anything.
  await guest.goto(`${home}/members`);
  await expect(guest.getByRole("listitem").filter({ hasText: "Claire Miller" })).toBeVisible();
  await expect(guest.getByRole("button", { name: /Invite|Manage/ })).toHaveCount(0);

  await page.reload();
  const row = page.getByRole("listitem").filter({ hasText: email });
  await row.getByRole("button", { name: "Manage Sam Sitter" }).click();
  await page.getByRole("dialog").getByLabel("Role").selectOption("CAREGIVER");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Caregiver", { exact: true })).toBeVisible();

  await row.getByRole("button", { name: "Manage Sam Sitter" }).click();
  await page.getByRole("button", { name: "Remove from household" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0); // An open dialog hides the list from getByRole.
  await expect(row).toBeHidden();
  await guest.reload();
  await expect(guest.getByRole("heading", heading("Page not found"))).toBeVisible();
  await guest.context().close();
});

test("outsiders can't open a household, and the wrong account can't use a link", async ({ page, home, browser }) => {
  const link = await invite(page, home, "someone.else@example.com", "VIEWER");
  const outsider = await newDevice(browser);
  await outsider.goto("/register");
  await fill(field(outsider, "Name"), "Out Sider");
  await fill(field(outsider, "Email"), `${randomUUID()}@example.com`);
  await fill(field(outsider, "Password"), PASSWORD);
  await outsider.getByRole("button", { name: "Create account" }).click();
  await expect(outsider.getByRole("heading", heading("Set up your household"))).toBeVisible();

  for (const path of ["overview", "pets", "members", "settings"]) {
    await outsider.goto(`${home}/${path}`);
    await expect(outsider.getByRole("heading", heading("Page not found")), path).toBeVisible();
    await expect(outsider.getByText("Claire Miller")).toHaveCount(0);
  }
  await outsider.goto(link);
  await expect(outsider.getByText("This invitation is for so•••@example.com")).toBeVisible();
  await expect(outsider.getByRole("button", { name: "Join household" })).toHaveCount(0);
  await outsider.context().close();
});

test("switch between two households, which the menus and the home page follow", async ({ page, home }, info) => {
  const second = await createHousehold(page, "Beach House");
  expect(second).not.toBe(home);
  const openSwitcher = async () => {
    if (info.project.name === "phone") await page.getByRole("button", { name: "More" }).click();
    else await page.getByRole("button", { name: /Beach House|The Millers/ }).click();
  };
  await openSwitcher();
  await page.getByRole("dialog").getByRole("link", { name: /The Millers/ }).click();
  await expect(page).toHaveURL(`${home}/overview`);
  await expect(page.getByRole("dialog")).toBeHidden();

  // Account has no household in its address, so the menus keep the last one.
  await page.goto("/account");
  await openSwitcher();
  await expect(page.getByRole("dialog").getByRole("link", { name: /The Millers/ })).toHaveAttribute("aria-current", "true");
  await page.goto("/");
  await expect(page).toHaveURL(`${home}/overview`);
});

test("rename the household; the owner can't leave it", async ({ page, home }) => {
  await page.goto(`${home}/settings`);
  await fill(field(page, "Household name"), "Miller Farm");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await page.reload();
  await expect(field(page, "Household name")).toHaveValue("Miller Farm");
  await expect(page.getByText("Nobody else is in this household yet.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Leave household" })).toHaveCount(0);
});
