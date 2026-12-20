// Catalog built from the START merch designs. Names, prices and sizes are still stand-ins until finance
// confirms the real ones (they load as data, no code change). Prices are centavos. Photos are WebP files in
// public/products named after the slug (apparel has a -front and a -back).
import type { ProductImage, ProductSize } from "./schema";
import { STICKER_DESIGNS, STICKER_SHEETS, STICKER_SHEET_TYPE } from "../lib/sticker-sheets";

const sizes = (list: string[]): ProductSize[] => list.map((size) => ({ size, available: true }));
const SHIRT = sizes(["XS", "S", "M", "L", "XL", "2XL"]);
const JACKET = sizes(["S", "M", "L", "XL", "2XL"]);
const ONE_SIZE = sizes(["One size"]);

type Seed = {
  slug: string;
  code?: string | null;
  name: string;
  productType: string;
  designVariant: string | null;
  priceCentavos: number;
  sizes: ProductSize[];
  images: ProductImage[];
  // Only the sticker sheets set this: they start switched off until finance turns them on.
  active?: boolean;
};

const photo = (file: string): ProductImage => ({ url: `/products/${file}.webp`, kind: "flat" });
const single = (slug: string) => [photo(slug)];
const frontBack = (slug: string) => [photo(`${slug}-front`), photo(`${slug}-back`)];

// Sticker designs (ST01-ST16, names and codes in src/lib/sticker-sheets.ts). The slugs keep the original design
// numbers, so removed duplicates leave gaps (02, 04, 06 were the "(A)" copies of Just Start, START-DOST Star and
// Innovate). Single stickers are no longer sold (SINGLE_STICKERS_ON_SALE); the rows stay so old orders and links work.
const PINS: [string, string, string][] = [
  ["PN01", "Nova Peace Sign Pin", "Star"],
  ["PN02", "Technoscholars Unite Pin", "Unite"],
  ["PN03", "START Emblem Pin", "Logo"],
  ["PN04", "Technoscholar Para sa Bayan Pin", "Para Sa Bayan"],
  ["PN05", "I \u2665 My CEO Pin", "CEO"],
];

const num = (i: number) => String(i + 1).padStart(2, "0");

export const PRODUCTS: Seed[] = [
  { slug: "tshirt-design-a", code: "TS01", name: "START Mosaic Tee \u2022 Black Stripe", productType: "tshirt", designVariant: "A", priceCentavos: 45000, sizes: SHIRT, images: frontBack("tshirt-design-a") },
  { slug: "tshirt-design-b", code: "TS02", name: "START Mosaic Tee \u2022 Blue Diagonal", productType: "tshirt", designVariant: "B", priceCentavos: 45000, sizes: SHIRT, images: frontBack("tshirt-design-b") },
  { slug: "jacket", code: "JK01", name: "START Orbit Jacket \u2022 Horizon Blue", productType: "jacket", designVariant: "1", priceCentavos: 120000, sizes: JACKET, images: frontBack("jacket") },
  { slug: "jacket-design-2", code: "JK02", name: "START Orbit Jacket \u2022 Midnight Navy", productType: "jacket", designVariant: "2", priceCentavos: 120000, sizes: JACKET, images: frontBack("jacket-design-2") },
  { slug: "lanyard-light", code: "ID01", name: "START ID Lace \u2022 Signature", productType: "lanyard", designVariant: "01", priceCentavos: 12000, sizes: ONE_SIZE, images: single("lanyard-light") },
  { slug: "lanyard-02", code: "ID02", name: "START ID Lace \u2022 Para sa Masa \u2022 Tricolor", productType: "lanyard", designVariant: "02", priceCentavos: 12000, sizes: ONE_SIZE, images: single("lanyard-02") },
  { slug: "lanyard-03", code: "ID03", name: "START ID Lace \u2022 Para sa Masa \u2022 Skyline", productType: "lanyard", designVariant: "03", priceCentavos: 12000, sizes: ONE_SIZE, images: single("lanyard-03") },
  { slug: "lanyard-04", code: "ID04", name: "START ID Lace \u2022 Para sa Masa \u2022 Gold", productType: "lanyard", designVariant: "04", priceCentavos: 12000, sizes: ONE_SIZE, images: single("lanyard-04") },
  { slug: "lanyard-05", code: "ID05", name: "START ID Lace \u2022 Para sa Masa \u2022 Ink", productType: "lanyard", designVariant: "05", priceCentavos: 12000, sizes: ONE_SIZE, images: single("lanyard-05") },
  { slug: "tote-light", code: "TB01", name: "Together, We START Tote White", productType: "tote", designVariant: null, priceCentavos: 25000, sizes: ONE_SIZE, images: single("tote-light") },
  // tote-dark is on sale with its own live photo. Only a placeholder SVG is committed, so the sync script
  // (scripts/sync-merch.mts) leaves its live images alone: it only writes photos that are real .webp files.
  { slug: "tote-dark", code: "TB02", name: "Together, We START Tote Black", productType: "tote", designVariant: null, priceCentavos: 25000, sizes: ONE_SIZE, images: [{ url: "/products/tote-dark.svg", kind: "flat" }] },
  ...PINS.map(([code, name, variant], i): Seed => ({ slug: `pin-${num(i)}`, code, name, productType: "pin", designVariant: variant, priceCentavos: 8000, sizes: ONE_SIZE, images: single(`pin-${num(i)}`) })),
  ...STICKER_DESIGNS.map((d): Seed => ({ slug: d.slug, code: d.code, name: `${d.name} Sticker`, productType: "sticker", designVariant: d.label, priceCentavos: 3000, sizes: ONE_SIZE, images: single(d.slug) })),
  // SS01-SS03: A4 sticker sheets, the way stickers are sold now (src/lib/sticker-sheets.ts). Off until finance switches them on.
  ...STICKER_SHEETS.map((s): Seed => ({ slug: s.slug, code: s.code, name: s.name, productType: STICKER_SHEET_TYPE, designVariant: null, priceCentavos: s.priceCentavos, sizes: ONE_SIZE, images: single(s.slug), active: false })),
  // PK01, pick any 5 of the 16 stickers (src/lib/sticker-pack.ts). Not sold any more: sheets replaced it. The row stays so
  // old orders keep their product. PRICE IS A PLACEHOLDER (5 x the old single sticker price).
  { slug: "sticker-pack", code: "PK01", name: "START Mix & Match Sticker Pack", productType: "sticker_pack", designVariant: null, priceCentavos: 15000, sizes: ONE_SIZE, images: [photo("sticker-01"), photo("sticker-11"), photo("sticker-18")] },
];

// Products no longer sold: old placeholders with no design, and duplicate stickers. The sync script
// switches them off (never deletes), so any order that includes them stays readable.
export const RETIRED_SLUGS = ["lanyard-dark", "sticker-02", "sticker-04", "sticker-06"];

// Four payment channels the buyer can choose from, to avoid transfer fees. QR images are
// uploaded to Drive in sub-sprint 1D, never committed to git.
export const PAYMENT_CHANNELS = [
  { key: "gcash", label: "GCash", sortOrder: 1 },
  { key: "landbank", label: "Landbank", sortOrder: 2 },
  { key: "gotyme", label: "GoTyme", sortOrder: 3 },
  { key: "maribank", label: "MariBank", sortOrder: 4 },
];
