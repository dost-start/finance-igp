import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { signInAdmin } from "./helpers";

// Sprint 3: the landing page (countdown, teaser, launch view) and the launch date setting.
const START = new Date();
const sql = postgres(process.env.DATABASE_URL ?? "", { prepare: false, max: 1 });
// Assume the real row exists until setup proves otherwise: if setup fails (a database timeout), cleanup
// must leave the live setting alone, not delete it.
let hadSetting = true;
let original = "";

test.beforeAll(async () => {
  const rows = await sql`select value from store_settings where key = 'launch_at'`;
  hadSetting = rows.length > 0;
  original = rows[0]?.value ?? "";
});

test.afterAll(async () => {
  if (!hadSetting) await sql`delete from store_settings where key = 'launch_at'`;
  else if (original) await sql`update store_settings set value = ${original} where key = 'launch_at'`;
  await sql`delete from audit_logs where created_at >= ${START}`;
  await sql.end();
});

test("the landing page counts down, previews the merch, and switches to the launch view on the launch date", async ({ page, context }) => {
  test.setTimeout(150_000);

  // The shop itself is the home page, always open to browse, with prices.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /The START\s*Collection/ })).toBeVisible();
  await expect(page.locator("main")).toContainText("₱");

  // 1. Finance sets a launch date that has not come yet.
  await signInAdmin(context);
  await page.goto("/admin/settings");
  await page.getByLabel("New date and time (Manila)").fill("2030-01-15T09:30");
  await page.getByRole("button", { name: "Save launch date" }).click();
  await expect(page.getByText("Launch date saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Launch date: January 15, 2030 at 9:30 AM \(Manila time\)/ })).toBeVisible();
  await page.goto("/launch");
  // 2. A visitor sees the countdown to it and a teaser without prices.
  await expect(page.getByRole("heading", { name: "START: COLLECTIONS", exact: true })).toBeVisible();
  await expect(page.getByText("The store opens in")).toBeVisible();
  await expect(page.getByText("Opens January 15, 2030 at 9:30 AM (Manila time)")).toBeVisible();
  await expect(page.getByRole("heading", { name: "A sneak peek" })).toBeVisible();
  await expect(page.getByText("Coming soon").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Shop now" })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("₱"); // prices wait for launch day
  await expect(page.locator("[data-slot=puzzle]")).toHaveCount(0); // the puzzle feature was dropped

  // 4. A date in the past shows the launch view: the store is open, the lineup has prices and links, Shop now goes to the shop.
  await page.goto("/admin/settings");
  await page.getByLabel("New date and time (Manila)").fill("2026-10-01T09:00");
  await page.getByRole("button", { name: "Save launch date" }).click();
  await expect(page.getByText("The landing page is showing the launch view.")).toBeVisible();
  await page.goto("/launch");
  await expect(page.getByText("The store is open")).toBeVisible();
  await expect(page.getByRole("heading", { name: "The lineup" })).toBeVisible();
  await expect(page.locator("main")).toContainText("₱");
  await expect(page.getByText("Coming soon")).toHaveCount(0);
  await expect(page.getByText("The store opens in")).toHaveCount(0);
  const shopNow = page.getByRole("link", { name: "Shop now" });
  await expect(shopNow).toHaveAttribute("href", "/");
  await shopNow.click();
  await expect(page).toHaveURL(/:\d+\/$/);

  // 5. The status endpoint carries the date, and the change is in the audit log.
  const status = await (await page.request.get("/api/store")).json();
  expect(status.launchAt).toBe("2026-10-01T09:00:00+08:00");
  expect(status.locked).toBe(false);
  await page.goto("/admin/audit?action=launch.update");
  await expect(page.locator("tbody").getByText("Changed the launch date").first()).toBeVisible();
  await expect(page.locator("tbody").getByText(/From .* to October 1, 2026 at 9:00 AM \(Manila time\)/).first()).toBeVisible();

  // 6. A later date again: the countdown returns for visitors.
  await page.goto("/admin/settings");
  await page.getByLabel("New date and time (Manila)").fill("2030-01-15T09:30");
  await page.getByRole("button", { name: "Save launch date" }).click();
  await expect(page.getByText("Launch date saved.")).toBeVisible();
  await page.goto("/launch");
  await expect(page.getByText("The store opens in")).toBeVisible();
});
