import { cacheLife, cacheTag } from "next/cache";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { SINGLE_STICKERS_ON_SALE, STICKER_TYPE, isStickerCode } from "@/lib/sticker-pack";

// Single stickers can be taken off the shelf while their designs stay in the pick-5 pack (src/lib/sticker-pack.ts).
const onShelf = (p: { productType: string }) => SINGLE_STICKERS_ON_SALE || p.productType !== STICKER_TYPE;

// Catalog reads are cached for a few minutes so a launch-day crowd does not hit the database
// on every page view. Edits by tech admin show up within the cache lifetime.
export async function getActiveProducts() {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog"); // the product editor expires this tag so a saved edit shows at once
  const rows = await getDb()
    .select({
      id: schema.products.id,
      slug: schema.products.slug,
      name: schema.products.name,
      productType: schema.products.productType,
      priceCentavos: schema.products.priceCentavos,
      images: schema.products.images,
      sizes: schema.products.sizes,
    })
    .from(schema.products)
    .where(eq(schema.products.active, true))
    .orderBy(asc(schema.products.sortOrder));
  return rows.filter(onShelf);
}

// The sticker designs a buyer can put in a pack: active stickers that carry a finance code (ST01-ST16).
export async function getStickerDesigns() {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  const rows = await getDb()
    .select({ code: schema.products.code, name: schema.products.name, images: schema.products.images })
    .from(schema.products)
    .where(and(eq(schema.products.active, true), eq(schema.products.productType, STICKER_TYPE)))
    .orderBy(asc(schema.products.code));
  return rows.flatMap((r) => (r.code && isStickerCode(r.code) ? [{ code: r.code, name: r.name, image: r.images[0]?.url ?? "" }] : []));
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  const [product] = await getDb()
    .select()
    .from(schema.products)
    .where(and(eq(schema.products.slug, slug), eq(schema.products.active, true)))
    .limit(1);
  return product && onShelf(product) ? product : null;
}
