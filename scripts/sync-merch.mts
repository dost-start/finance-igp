// Brings an already-seeded database in line with the START merch designs in src/db/seed-data.ts.
// `npm run db:seed` never overwrites rows (so finance's edits survive), which means products that are
// already live need this one-off step: new designs are added, existing products get their new name,
// photos, design label, product code and shop order, and the old placeholders without a design are switched off.
// Rules (tested in src/db/sync-plan.test.ts): prices and the on/off switch of existing products are never changed;
// new products are added switched OFF; photos are only replaced by real .webp photos from the seed (a live photo is
// never overwritten by a placeholder); sizes change only where the release needs it (XS on tshirt-design-b).
//
// Dry run (default, writes nothing):  npx tsx --env-file=.env.local scripts/sync-merch.mts
// Apply:                               npx tsx --env-file=.env.local scripts/sync-merch.mts --yes
// Run it once, then wait a few minutes for the shop's cached catalog to refresh (or save any product in the admin).
import { eq, inArray } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { products } from "../src/db/schema";
import { PRODUCTS, RETIRED_SLUGS } from "../src/db/seed-data";
import { planSync } from "../src/db/sync-plan";

const apply = process.argv.includes("--yes");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const { sql, db } = createDb(url);

  const live = await db
    .select({ slug: products.slug, name: products.name, code: products.code, productType: products.productType, designVariant: products.designVariant, sortOrder: products.sortOrder, active: products.active, sizes: products.sizes, images: products.images })
    .from(products);
  const plan = planSync(live, PRODUCTS, RETIRED_SLUGS);

  console.log(`${apply ? "Applying" : "Dry run"}: add ${plan.add.length} (switched OFF), update ${plan.update.length}, switch off ${plan.retire.length}`);
  for (const { seed } of plan.add) console.log(`  ADD   ${seed.slug}: ${seed.code ?? "-"} "${seed.name}" (OFF)`);
  for (const u of plan.update) {
    const rename = u.fromName === u.toName ? `"${u.toName}" (name unchanged)` : `"${u.fromName}" -> "${u.toName}"`;
    console.log(`  EDIT  ${u.slug}: ${rename}${u.notes.length ? `; ${u.notes.join("; ")}` : ""}`);
  }
  for (const s of plan.retire) console.log(`  OFF   ${s}`);
  console.log("  Prices and the on/off switch of existing products are never changed.");
  if (!apply) {
    console.log("Nothing written. Add --yes to apply.");
    await sql.end();
    return;
  }

  await db.transaction(async (tx) => {
    for (const { seed, sortOrder } of plan.add) await tx.insert(products).values({ ...seed, sortOrder, active: false });
    for (const u of plan.update) await tx.update(products).set(u.set).where(eq(products.slug, u.slug));
    if (plan.retire.length) await tx.update(products).set({ active: false }).where(inArray(products.slug, plan.retire));
  });
  console.log("Done.");
  await sql.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
