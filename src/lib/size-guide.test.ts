import { describe, expect, it } from "vitest";
import { JACKET_GUIDE, SHIRT_GUIDE, chestAround, guideCell, sizeGuideFor } from "./size-guide";

describe("size guide", () => {
  it("covers shirts and jackets only", () => {
    expect(sizeGuideFor("tshirt")).toBe(SHIRT_GUIDE);
    expect(sizeGuideFor("jacket")).toBe(JACKET_GUIDE);
    expect(sizeGuideFor("pin")).toBeNull();
  });
  it("has the shirt measurements, 2XL to be announced", () => {
    expect(SHIRT_GUIDE.tolerance).toBe(0.5);
    expect(SHIRT_GUIDE.rows.map((r) => [r.size, r.width, r.length, r.armHole, r.sleeve])).toEqual([
      ["XS", 18, 25, 12, 7],
      ["S", 19, 26, 12, 7],
      ["M", 20, 27, 12, 7],
      ["L", 21, 28, 13, 7.5],
      ["XL", 22, 29, 13, 7.5],
      ["2XL", null, null, null, null],
    ]);
    const xxl = SHIRT_GUIDE.rows[5];
    expect(SHIRT_GUIDE.columns.map((c) => guideCell(xxl, c.key))).toEqual(["TBA", "TBA", "TBA", "TBA", "TBA"]);
  });
  it("has the jacket measurements and its extra note", () => {
    expect(JACKET_GUIDE.rows.map((r) => [r.size, r.width, r.length])).toEqual([["S", 20, 26], ["M", 21, 27], ["L", 22, 28], ["XL", 23, 29], ["2XL", 24, 30]]);
    expect(JACKET_GUIDE.notes).toContain("Jacket measurements may still change.");
    expect(SHIRT_GUIDE.notes).not.toContain("Jacket measurements may still change.");
    for (const g of [SHIRT_GUIDE, JACKET_GUIDE]) expect(g.notes[0]).toBe("PH sizes may run smaller than US sizes. Compare with a shirt you already own.");
  });
  it("shows chest around as width x 2", () => {
    expect(chestAround(20)).toBe(40);
    expect(chestAround(null)).toBeNull();
    expect(guideCell(SHIRT_GUIDE.rows[2], "chest")).toBe("40 in");
    expect(guideCell(JACKET_GUIDE.rows[0], "chest")).toBe("40 in");
  });
});
