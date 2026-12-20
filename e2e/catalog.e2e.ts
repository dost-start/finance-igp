import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { signInAdmin } from "./helpers";

// Sprint 3D: the Technology team adds products and sets photos without a code change. Throwaway tech
// admin and throwaway product; cleanup removes both and the audit rows from this run.
const RUN = Date.now();
const START = new Date();
const TECH = `e2e-catalog-tech-${RUN}@example.test`;
const FINANCE = `e2e-catalog-finance-${RUN}@example.test`;
const NAME = `E2E Catalog Tee ${RUN}`;
const SLUG = `e2e-catalog-tee-${RUN}`;

const sql = postgres(process.env.DATABASE_URL ?? "", { prepare: false, max: 1 });

test.beforeAll(async () => {
  await sql`insert into admin_accounts (name, email, role, active) values ('E2E tech', ${TECH}, 'tech', true), ('E2E finance', ${FINANCE}, 'finance', true)`;
});

test.afterAll(async () => {
  await sql`delete from audit_logs where created_at >= ${START}`;
  await sql`delete from products where slug = ${SLUG}`;
  await sql`delete from admin_accounts where email in (${TECH}, ${FINANCE})`;
  await sql.end();
});

test("tech adds a product with photos, finance cannot", async ({ page, context }) => {
  test.setTimeout(180_000);

  // Finance has no way in.
  await signInAdmin(context, FINANCE);
  await page.goto("/admin/products/new");
  await expect(page).toHaveURL(/\/admin\?notice=tech_only/);

  await context.clearCookies();
  await signInAdmin(context, TECH);
  await page.goto("/admin/products");
  await page.getByRole("link", { name: "Add a product" }).click();
  await expect(page.getByRole("heading", { name: "Add a product" })).toBeVisible();

  // Missing fields are explained and what was typed is kept.
  await page.getByLabel("Product name").fill(NAME);
  await page.getByLabel("Price in pesos").fill("350");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByText("Choose what kind of product it is")).toBeVisible();
  await expect(page.getByLabel("Product name")).toHaveValue(NAME);
  expect((await sql`select 1 from products where slug = ${SLUG}`).length).toBe(0);

  // A file that is not a picture never becomes a photo.
  await page.getByRole("radio", { name: "Pin" }).check({ force: true });
  await page.getByLabel("Choose photos").setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  const photos = page.getByRole("list", { name: "Product photos" }).getByRole("listitem");
  await expect(photos).toHaveCount(1);
  await expect(photos.getByRole("img")).toHaveAttribute("alt", /main photo/);
  await expect(photos.getByText("Uploading…")).toHaveCount(0);
  await page.getByRole("button", { name: "Remove photo 1" }).click();
  expect((await sql`select 1 from products where slug = ${SLUG}`).length).toBe(0);

  // A good one. The web address is made from the name; a preview shows while typing.
  await page.getByLabel("Choose photos").setInputFiles(["public/products/sticker-01.webp", "public/products/sticker-03.webp"]);
  await expect(photos).toHaveCount(2);
  await expect(photos.getByText("Uploading…")).toHaveCount(0);
  await page.getByLabel("Web address").fill(SLUG);
  await page.getByRole("checkbox", { name: /Hidden from the shop/ }).check({ force: true });
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByText(`Saved “${NAME}”.`)).toBeVisible();
  const [row] = await sql`select name, product_type, price_centavos, active, images, sort_order from products where slug = ${SLUG}`;
  expect(row.price_centavos).toBe(35000);
  expect(row.product_type).toBe("pin");
  expect(row.active).toBe(true);
  expect(row.images.map((i: { url: string }) => i.url)).toEqual([expect.stringMatching(/^\/api\/product-photo\//), expect.stringMatching(/^\/api\/product-photo\//)]);

  // The same web address cannot be used twice.
  await page.goto("/admin/products/new");
  await page.getByLabel("Product name").fill("Another");
  await page.getByRole("radio", { name: "Tote" }).check({ force: true });
  await page.getByLabel("Web address").fill(SLUG);
  await page.getByLabel("Price in pesos").fill("100");
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByText("already used")).toBeVisible();

  // It is in the shop with its photo.
  await page.goto("/");
  const card = page.locator("li", { hasText: NAME });
  await expect(card).toContainText("₱350");
  await expect(card.locator("img")).toHaveCount(1);
  await page.goto(`/products/${SLUG}`);
  await expect(page.getByRole("heading", { name: NAME })).toBeVisible();

  // Edit: change the photos and see the change.
  await page.goto("/admin/products");
  await page.locator("tr", { hasText: NAME }).getByRole("link", { name: "Edit" }).click();
  await expect(photos).toHaveCount(2);
  await page.getByRole("button", { name: "Remove photo 1" }).click();
  await expect(photos).toHaveCount(1);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(`Saved “${NAME}”.`)).toBeVisible();
  const [edited] = await sql`select images from products where slug = ${SLUG}`;
  expect(edited.images.map((i: { url: string }) => i.url)).toEqual([row.images[1].url]);
});
