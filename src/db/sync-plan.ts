import type { ProductImage, ProductSize } from "./schema";

// The rules scripts/sync-merch.mts follows, kept free of the database so they can be tested.
// The script brings live products in line with src/db/seed-data.ts without undoing what finance set:
//  - price and the on/off switch of an existing product are never touched;
//  - new products are always added switched OFF;
//  - photos are replaced only when the seed has real photos (.webp files); a placeholder .svg never overwrites a live photo;
//  - sizes change only where this release needs it (see SIZE_ADDITIONS), keeping every other size and its availability.

export type SeedLike = {
  slug: string;
  code?: string | null;
  name: string;
  productType: string;
  designVariant: string | null;
  priceCentavos: number;
  sizes: ProductSize[];
  images: ProductImage[];
};
export type LiveRow = { slug: string; name: string; code: string | null; productType: string; designVariant: string | null; sortOrder: number; active: boolean; sizes: ProductSize[]; images: ProductImage[] };

// Sizes this release adds to an existing product when missing: [size to add, size it goes before].
export const SIZE_ADDITIONS: Record<string, { add: string; before: string }> = {
  "tshirt-design-b": { add: "XS", before: "S" },
};

export const isRealPhoto = (img: ProductImage) => /\.webp$/i.test(img.url);
export const seedHasRealPhotos = (seed: Pick<SeedLike, "images">) => seed.images.length > 0 && seed.images.every(isRealPhoto);

// The sizes after the sync, or null when nothing changes. Never removes a size and never changes availability.
export function syncedSizes(slug: string, live: ProductSize[]): ProductSize[] | null {
  const rule = SIZE_ADDITIONS[slug];
  if (!rule || live.some((s) => s.size === rule.add)) return null;
  const at = live.findIndex((s) => s.size === rule.before);
  const added: ProductSize = { size: rule.add, available: true };
  return at === -1 ? [added, ...live] : [...live.slice(0, at), added, ...live.slice(at)];
}

export type Update = {
  slug: string;
  fromName: string;
  toName: string;
  set: { name: string; code: string | null; productType: string; designVariant: string | null; sortOrder: number; images?: ProductImage[]; sizes?: ProductSize[] };
  notes: string[];
};
export type Plan = { add: { seed: SeedLike; sortOrder: number }[]; update: Update[]; retire: string[] };

export function planSync(live: readonly LiveRow[], seeds: readonly SeedLike[], retired: readonly string[]): Plan {
  const bySlug = new Map(live.map((r) => [r.slug, r]));
  const plan: Plan = { add: [], update: [], retire: retired.filter((s) => bySlug.get(s)?.active) };
  seeds.forEach((seed, sortOrder) => {
    const row = bySlug.get(seed.slug);
    if (!row) {
      plan.add.push({ seed, sortOrder });
      return;
    }
    const set: Update["set"] = { name: seed.name, code: seed.code ?? null, productType: seed.productType, designVariant: seed.designVariant, sortOrder };
    const notes: string[] = [];
    if (seedHasRealPhotos(seed)) set.images = seed.images;
    else notes.push("photos left as they are (the seed has no real photo)");
    const sizes = syncedSizes(seed.slug, row.sizes);
    if (sizes) {
      set.sizes = sizes;
      notes.push(`sizes: add ${SIZE_ADDITIONS[seed.slug].add} (now ${sizes.map((s) => s.size).join(", ")})`);
    }
    plan.update.push({ slug: seed.slug, fromName: row.name, toName: seed.name, set, notes });
  });
  return plan;
}
