// Sticker sheets (SS01-SS03): the way stickers are sold from release 1.2.0. Single stickers and the pick-5 pack
// are off (src/lib/sticker-pack.ts); a sheet is one A4 print of several designs for one price.
// The sticker designs and the contents of each sheet live here, in one place, so the seed, the product page,
// the shop card and the tests all read the same lists.

export const STICKER_SHEET_TYPE = "sticker_sheet";

// The sixteen designs by finance code. `slug` is the single sticker's product slug (old links keep working),
// `name` is the design's name without the word "Sticker" (the single product is "<name> Sticker").
export const STICKER_DESIGNS = [
  { code: "ST01", slug: "sticker-01", name: "Five-Star START", label: "Stars" },
  { code: "ST02", slug: "sticker-03", name: "Just START \u2022 Sunburst", label: "Just Start" },
  { code: "ST03", slug: "sticker-05", name: "START-DOST \u2022 Nova", label: "Star" },
  { code: "ST04", slug: "sticker-07", name: "United, We Innovate", label: "Innovate" },
  { code: "ST05", slug: "sticker-08", name: "Technoscholars Unite", label: "Technoscholars" },
  { code: "ST06", slug: "sticker-19", name: "Just START \u2022 On Screen", label: "Just Start Monitor" },
  { code: "ST07", slug: "sticker-09", name: "Nova Says Hi", label: "Waving Star" },
  { code: "ST08", slug: "sticker-10", name: "START Now \u2022 Retro Monitor", label: "Start Now" },
  { code: "ST09", slug: "sticker-11", name: "90% Vibes, 10% Code", label: "Vibes" },
  { code: "ST10", slug: "sticker-12", name: "Live Laugh Love Claude", label: "Claude" },
  { code: "ST11", slug: "sticker-13", name: "STARTUP Rocket", label: "Rocket" },
  { code: "ST12", slug: "sticker-14", name: "In the Middle of a Rebrand", label: "Rebrand" },
  { code: "ST13", slug: "sticker-15", name: "Pixel Desktop", label: "Folder" },
  { code: "ST14", slug: "sticker-16", name: "<tech_4_people>", label: "tech_4_people" },
  { code: "ST15", slug: "sticker-17", name: "<div>a", label: "div>a" },
  { code: "ST16", slug: "sticker-18", name: "Do You Accept Cookies?", label: "Cookies" },
] as const;

export type StickerSheet = { code: string; slug: string; name: string; designs: readonly string[]; priceCentavos: number; mini?: boolean };

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `ST${String(from + i).padStart(2, "0")}`);

export const STICKER_SHEETS: readonly StickerSheet[] = [
  { code: "SS01", slug: "sheet-start-squad", name: "START Squad Sticker Sheet", designs: ["ST01", "ST02", "ST03", "ST04", "ST05", "ST06", "ST07", "ST11"], priceCentavos: 3000 },
  { code: "SS02", slug: "sheet-debug-mode", name: "Debug Mode Sticker Sheet", designs: ["ST08", "ST09", "ST10", "ST12", "ST13", "ST14", "ST15", "ST16"], priceCentavos: 3000 },
  { code: "SS03", slug: "sheet-mini-mix", name: "The Mini Mix Sticker Sheet", designs: range(1, 16), priceCentavos: 3000, mini: true },
];

export const designName = (code: string): string | undefined => STICKER_DESIGNS.find((d) => d.code === code)?.name;
export const sheetBySlug = (slug: string): StickerSheet | undefined => STICKER_SHEETS.find((s) => s.slug === slug);

// "A4 sheet, 8 stickers" for the product page.
export const sheetSummary = (sheet: Pick<StickerSheet, "designs">): string => `A4 sheet, ${sheet.designs.length} stickers`;
export const sheetDesignNames = (sheet: Pick<StickerSheet, "designs">): string[] => sheet.designs.map((c) => designName(c) ?? c);
