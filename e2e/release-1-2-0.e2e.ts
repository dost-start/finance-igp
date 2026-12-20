import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { PHONE, drawReceipt, fillCheckout, placeOrder, signInAdmin } from "./helpers";

// Release 1.2.0: sticker sheets, single stickers off, corrected receipts, unpaid cancel, shipping and delivery.
const RUN = Date.now();
const START = new Date();
const email = (n: string) => `e2e-r120-${n}-${RUN}@example.test`;
const like = `e2e-r120-%-${RUN}@example.test`;
const SHEETS = ["sheet-start-squad", "sheet-debug-mode", "sheet-mini-mix"];

const sql = postgres(process.env.DATABASE_URL ?? "", { prepare: false, max: 1 });
let wereOff: string[] = [];

test.beforeAll(async () => {
  const rows = await sql`select slug, active from products where slug in ${sql(SHEETS)}`;
  if (rows.length !== SHEETS.length) throw new Error("The three sticker sheets are not in this database. Run db:seed on a test database first.");
  wereOff = rows.filter((r) => !r.active).map((r) => r.slug as string);
  await sql`update products set active = true where slug in ${sql(SHEETS.slice(1))}`;
});

test.afterAll(async () => {
  if (wereOff.length) await sql`update products set active = false where slug in ${sql(wereOff)}`;
  await sql`delete from orders where email like ${like}`;
  await sql`delete from email_logs where recipient like ${like}`;
  await sql`delete from audit_logs where created_at >= ${START}`;
  const [{ n }] = await sql`select count(*)::int as n from orders`;
  if (n === 0) await sql`select setval('order_number_seq', 1, false)`;
  await sql.end();
});

test("three sheets in one order, and an old single sticker in the cart is refused", async ({ page, context }) => {
  test.setTimeout(180_000);
  // Switched on the way the Technology team does it at release, which also refreshes the shop page at once.
  const [{ id: squad }] = await sql`select id from products where slug = ${SHEETS[0]}`;
  await sql`update products set active = false where id = ${squad}`;
  await signInAdmin(context);
  await page.goto(`/admin/products/${squad}`);
  await page.getByRole("checkbox", { name: /Hidden from the shop/ }).check({ force: true });
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Saved “/)).toBeVisible();
  await context.clearCookies();
  await page.goto("/");
  await expect(page.locator('a[href^="/products/sheet-"]')).toHaveCount(3);
  await expect(page.locator('a[href^="/products/sticker-"]:not([href$="/sticker-pack"])')).toHaveCount(0);

  for (const slug of [...SHEETS, SHEETS[0]]) {
    await page.goto(`/products/${slug}`);
    await page.getByRole("button", { name: "Add to cart" }).click();
    await page.getByText("Added to your cart.").waitFor();
  }
  await page.goto("/cart");
  await page.getByRole("link", { name: "Checkout" }).click();
  await fillCheckout(page, { name: "R120 Sheets", email: email("sheets") });
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.waitForURL(/\/pay\/[0-9a-f-]{36}$/);
  const uuid = page.url().split("/").pop() as string;
  const [order] = await sql`select total_centavos from orders where id = ${uuid}`;
  expect(order.total_centavos).toBe(12000);
  const items = await sql`select p.slug, i.quantity from order_items i join products p on p.id = i.product_id where i.order_uuid = ${uuid} order by p.slug`;
  expect(items.map((i) => [i.slug, i.quantity])).toEqual([["sheet-debug-mode", 1], ["sheet-mini-mix", 1], ["sheet-start-squad", 2]]);

  // A cart saved before the release still holds a single sticker.
  const [sticker] = await sql`select id from products where slug = 'sticker-01'`;
  await page.goto("/products/sheet-mini-mix");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByText("Added to your cart.").waitFor();
  const swapped = await page.evaluate((id) => {
    for (const key of Object.keys(localStorage)) {
      const raw = localStorage.getItem(key) ?? "";
      if (!raw.includes("sheet-mini-mix")) continue;
      const cart = JSON.parse(raw);
      const lines = Array.isArray(cart) ? cart : cart.items;
      for (const l of lines) if (l.slug === "sheet-mini-mix") Object.assign(l, { productId: id, slug: "sticker-01", name: "Five-Star START Sticker" });
      localStorage.setItem(key, JSON.stringify(cart));
      return true;
    }
    return false;
  }, sticker.id as string);
  expect(swapped).toBe(true);
  await page.goto("/cart");
  await expect(page.getByText("Single stickers are no longer sold").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Checkout" })).toHaveCount(0);
  await page.goto("/checkout");
  await expect(page.getByText("Your cart has stickers we no longer sell")).toBeVisible();
});

test("the size guide opens, closes with Escape and gives focus back", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/products/tshirt-design-a");
  const open = page.getByRole("button", { name: "Size guide" });
  await open.click();
  await expect(page.getByRole("dialog")).toContainText("TBA");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(open).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("the first visit follows the device theme, and a saved choice wins", async ({ browser, baseURL }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ baseURL, colorScheme });
    const page = await ctx.newPage();
    const problems: string[] = [];
    // data-reveal is the scroll effect marking a block before React attaches: an older, harmless warning.
    page.on("console", (m) => m.type() === "error" && /hydrat/i.test(m.text()) && !m.text().includes("data-reveal") && problems.push(m.text()));
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await page.evaluate(() => localStorage.setItem("theme", "light"));
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(problems).toEqual([]);
    await ctx.close();
  }
});

test("reject and replace the receipt twice, confirm, ship, deliver", async ({ page, context }) => {
  test.setTimeout(300_000);
  const uuid = await placeOrder(page, { name: "R120 Receipts", email: email("receipts"), reference: "5550000000001", receipt: { amount: "450.00" } });
  const [{ order_id: orderId, submission_reference: reference }] = await sql`select order_id, submission_reference from orders where id = ${uuid}`;
  await expect(page.getByText(reference)).toBeVisible();
  await expect(page.locator("body")).not.toContainText(orderId);

  // The reference is not an Order ID: tracking refuses it.
  await page.goto("/track");
  await page.getByLabel("Order ID").fill(reference);
  await page.getByLabel("Last 4 digits of your contact number").fill(PHONE.slice(-4));
  await page.getByRole("button", { name: "Track my order" }).click();
  await expect(page.getByRole("heading", { name: "Progress" })).toHaveCount(0);

  await signInAdmin(context);

  // The zoomed receipt scrolls with the keyboard alone: Tab from the "Open full size" link, then the arrow keys.
  await page.goto(`/admin/orders/${uuid}`);
  const picture = page.getByRole("region", { name: "Receipt picture" });
  await page.getByRole("button", { name: "300%" }).click();
  await expect.poll(() => picture.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await page.getByRole("link", { name: "Open full size" }).focus();
  await page.keyboard.press("Tab");
  await expect(picture).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => picture.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  if (process.env.SHOTS) await picture.screenshot({ path: `${process.env.SHOTS}/receipt-focus.png` });

  for (const next of ["5550000000002", "5550000000003"]) {
    await page.goto(`/admin/orders/${uuid}`);
    await page.getByLabel("Reason for rejecting").selectOption("Incorrect amount");
    await page.getByRole("button", { name: "Reject payment" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Payment rejected" })).toBeVisible();
    await page.goto(`/admin/orders/${uuid}`);
    const image = await drawReceipt(page, { amount: "450.00", reference: next });
    await page.getByLabel("Receipt image").setInputFiles({ name: "r.png", mimeType: "image/png", buffer: image });
    await page.getByLabel("Reference number").fill(next);
    await page.getByRole("button", { name: "Save corrected receipt" }).click();
    await expect(page.getByRole("button", { name: "Confirm payment" })).toBeVisible();
  }
  const old = await sql`select id, reference_number from replaced_receipts where order_uuid = ${uuid} order by created_at`;
  expect(old.map((r) => r.reference_number)).toEqual(["5550000000001", "5550000000002"]);
  expect((await sql`select reference_number from payment_proofs where order_uuid = ${uuid}`).map((r) => r.reference_number)).toEqual(["5550000000003"]);
  await expect(page.getByRole("link", { name: /View this receipt/ })).toHaveCount(2);
  for (const r of old) expect((await page.request.get(`/api/admin/receipts/replaced/${r.id}`)).status()).toBe(200);

  // Once in the list and once in the CSV, found by the reference.
  await page.goto(`/admin?q=${reference.toLowerCase()}`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  const csv = await (await page.request.get(`/api/admin/orders/export?q=${reference}`)).text();
  expect(csv.split("\r\n").filter((l) => l.includes(orderId))).toHaveLength(1);

  await page.goto(`/admin/orders/${uuid}`);
  await page.getByRole("button", { name: "Confirm payment" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Payment confirmed" })).toBeVisible();

  await page.goto(`/admin/orders/${uuid}`);
  await page.getByLabel(/Production batch/).first().fill(`Batch ${RUN}`);
  await page.getByRole("button", { name: "Move to In Production" }).click();
  await expect(page.getByRole("button", { name: "Move to Out for Shipping" })).toBeVisible();
  await page.goto(`/admin/packing-list?batch=${encodeURIComponent(`Batch ${RUN}`)}`);
  await expect(page.getByRole("heading", { name: orderId })).toBeVisible();
  await expect(page.locator(".packing-order")).toHaveCount(1);

  // A problem keeps what was typed.
  await page.goto(`/admin/orders/${uuid}`);
  await page.getByLabel("Courier", { exact: true }).selectOption("LBC");
  await page.getByLabel("Tracking number").fill("LBC-777");
  await page.getByLabel(/Courier tracking link/).fill("http://example.com/x");
  await page.getByRole("button", { name: "Move to Out for Shipping" }).click();
  await expect(page.getByText("The tracking link must start with https://")).toBeVisible();
  await expect(page.getByLabel("Tracking number")).toHaveValue("LBC-777");
  await expect(page.getByLabel("Courier", { exact: true })).toHaveValue("LBC");
  await page.getByLabel(/Courier tracking link/).fill("https://example.com/x");
  await page.getByRole("button", { name: "Move to Out for Shipping" }).click();
  await page.getByLabel("Delivery note").fill("SECRET rider message");
  await page.getByRole("button", { name: "Move to Received Successfully" }).click();
  await expect(page.getByText("No further steps for this order.")).toBeVisible();

  await context.clearCookies();
  for (const r of old) expect((await page.request.get(`/api/admin/receipts/replaced/${r.id}`)).status()).toBe(401);
  await page.goto("/track");
  await page.getByLabel("Order ID").fill(orderId);
  await page.getByLabel("Last 4 digits of your contact number").fill(PHONE.slice(-4));
  await page.getByRole("button", { name: "Track my order" }).click();
  await expect(page.getByText("LBC-777")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("SECRET");
});

test("an order with no money received closes without refund steps", async ({ page, context }) => {
  test.setTimeout(180_000);
  const uuid = await placeOrder(page, { name: "R120 Unpaid", email: email("unpaid"), reference: "5550000000009", receipt: { amount: "450.00" } });
  await signInAdmin(context);
  page.on("dialog", (d) => void d.accept());
  await page.goto(`/admin/orders/${uuid}`);
  await page.getByLabel(/Reason for canceling/).fill("No payment arrived");
  await page.getByLabel("No", { exact: true }).check();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText("No further steps for this order.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Refund/ })).toHaveCount(0);
  const [row] = await sql`select status, amount_received_centavos from orders where id = ${uuid}`;
  expect(row).toEqual({ status: "canceled", amount_received_centavos: 0 });

  // The payment turns up later: a bad amount is refused, the real one opens the refund steps, and no email goes out yet.
  const emails = async () => (await sql`select template from email_outbox where order_uuid = ${uuid}`).map((r) => r.template);
  const before = await emails();
  await page.getByText("Money was found later").click();
  await page.getByLabel("Amount found (pesos)").fill("0");
  await page.getByRole("button", { name: "Record the money" }).click();
  await expect(page.getByText("Enter the amount found in pesos")).toBeVisible();
  await page.getByLabel("Amount found (pesos)").fill("400");
  await page.getByRole("button", { name: "Record the money" }).click();
  await expect(page.getByText("Amount recorded. You can start the refund now.")).toBeVisible();
  await expect(page.getByText("Money was found later")).toHaveCount(0);
  expect(await emails()).toEqual(before);
  await expect(page.getByLabel("Refund amount (pesos)")).toHaveValue("400");
  await page.getByRole("button", { name: "Move to Refund in Process" }).click();
  await expect(page.getByLabel("Payout reference")).toBeVisible();
  const [after] = await sql`select status, amount_received_centavos, refund_centavos from orders where id = ${uuid}`;
  expect(after).toEqual({ status: "refund_in_process", amount_received_centavos: 40000, refund_centavos: 40000 });
  expect(await emails()).toContain("7-refund-in-process");
  const [found] = await sql`select count(*)::int as n from audit_logs where action = 'payment.found' and order_uuid = ${uuid}`;
  expect(found.n).toBe(1);
});
