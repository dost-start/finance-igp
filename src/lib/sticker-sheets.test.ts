import { describe, expect, it } from "vitest";
import { PRODUCTS } from "@/db/seed-data";
import { STICKER_DESIGNS, STICKER_SHEETS, STICKER_SHEET_TYPE, designName, sheetBySlug, sheetDesignNames, sheetSummary } from "./sticker-sheets";

describe("sticker sheets", () => {
  it("has the three sheets at PHP 30", () => {
    expect(STICKER_SHEETS.map((s) => [s.code, s.slug, s.designs.length, s.priceCentavos])).toEqual([
      ["SS01", "sheet-start-squad", 8, 3000],
      ["SS02", "sheet-debug-mode", 8, 3000],
      ["SS03", "sheet-mini-mix", 16, 3000],
    ]);
  });

  it("splits the sixteen designs between the two eight-sticker sheets", () => {
    const [a, b, mix] = STICKER_SHEETS;
    expect(a.designs).toEqual(["ST01", "ST02", "ST03", "ST04", "ST05", "ST06", "ST07", "ST11"]);
    expect(b.designs).toEqual(["ST08", "ST09", "ST10", "ST12", "ST13", "ST14", "ST15", "ST16"]);
    expect([...a.designs, ...b.designs].sort()).toEqual([...mix.designs]);
    expect(mix.designs).toEqual(STICKER_DESIGNS.map((d) => d.code));
  });

  it("only lists designs that exist", () => {
    for (const s of STICKER_SHEETS) for (const c of s.designs) expect(designName(c)).toBeTruthy();
  });

  it("words the product page line and design list", () => {
    expect(sheetSummary(sheetBySlug("sheet-start-squad")!)).toBe("A4 sheet, 8 stickers");
    expect(sheetSummary(sheetBySlug("sheet-mini-mix")!)).toBe("A4 sheet, 16 stickers");
    expect(sheetDesignNames(sheetBySlug("sheet-start-squad")!)[0]).toBe("Five-Star START");
    expect(sheetBySlug("tshirt-design-a")).toBeUndefined();
  });

  it("is seeded switched off, one size, with its committed photo", () => {
    for (const s of STICKER_SHEETS) {
      const p = PRODUCTS.find((x) => x.slug === s.slug)!;
      expect(p.productType).toBe(STICKER_SHEET_TYPE);
      expect(p.code).toBe(s.code);
      expect(p.active).toBe(false);
      expect(p.sizes).toEqual([{ size: "One size", available: true }]);
      expect(p.images[0].url).toBe(`/products/${s.slug}.webp`);
    }
  });
});

describe("seeded names and codes", () => {
  const bySlug = (slug: string) => PRODUCTS.find((p) => p.slug === slug)!;
  it("uses the new names and keeps every slug", () => {
    expect([bySlug("tshirt-design-a").code, bySlug("tshirt-design-a").name]).toEqual(["TS01", "START Mosaic Tee \u2022 Black Stripe"]);
    expect([bySlug("jacket-design-2").code, bySlug("jacket-design-2").name]).toEqual(["JK02", "START Orbit Jacket \u2022 Midnight Navy"]);
    expect([bySlug("lanyard-04").code, bySlug("lanyard-04").name]).toEqual(["ID04", "START ID Lace \u2022 Para sa Masa \u2022 Gold"]);
    expect([bySlug("tote-dark").code, bySlug("tote-dark").name]).toEqual(["TB02", "Together, We START Tote Black"]);
    expect([bySlug("pin-05").code, bySlug("pin-05").name]).toEqual(["PN05", "I \u2665 My CEO Pin"]);
    expect([bySlug("sticker-03").code, bySlug("sticker-03").name]).toEqual(["ST02", "Just START \u2022 Sunburst Sticker"]);
    expect([bySlug("sticker-19").code, bySlug("sticker-19").name]).toEqual(["ST06", "Just START \u2022 On Screen Sticker"]);
    expect([bySlug("sticker-17").code, bySlug("sticker-17").name]).toEqual(["ST15", "<div>a Sticker"]);
  });
  it("has unique slugs and codes", () => {
    expect(new Set(PRODUCTS.map((p) => p.slug)).size).toBe(PRODUCTS.length);
    const codes = PRODUCTS.map((p) => p.code);
    expect(codes.every(Boolean)).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
  });
  it("sells XS to 2XL in both shirts", () => {
    const want = ["XS", "S", "M", "L", "XL", "2XL"];
    expect(bySlug("tshirt-design-a").sizes.map((s) => s.size)).toEqual(want);
    expect(bySlug("tshirt-design-b").sizes.map((s) => s.size)).toEqual(want);
  });
});
