import { describe, expect, it } from "vitest";
import { describeItem, describeSelection, normalizeSelection, selectionProblem, STICKER_PACK_SIZE } from "./sticker-pack";

const all = new Set(Array.from({ length: 16 }, (_, i) => `ST${String(i + 1).padStart(2, "0")}`));

describe("sticker pack selection", () => {
  it("is a pack of five", () => {
    expect(STICKER_PACK_SIZE).toBe(5);
  });

  it("accepts five different available designs", () => {
    expect(selectionProblem(["ST01", "ST02", "ST03", "ST04", "ST16"], all)).toBeNull();
  });

  it("refuses fewer or more than five", () => {
    expect(selectionProblem(["ST01", "ST02", "ST03", "ST04"], all)).toMatch(/exactly 5/);
    expect(selectionProblem(["ST01", "ST02", "ST03", "ST04", "ST05", "ST06"], all)).toMatch(/exactly 5/);
    expect(selectionProblem(undefined, all)).toMatch(/exactly 5/);
  });

  it("refuses a code that is not an available sticker", () => {
    expect(selectionProblem(["ST01", "ST02", "ST03", "ST04", "ST17"], all)).toMatch(/no longer available/);
    expect(selectionProblem(["ST01", "ST02", "ST03", "ST04", "TS01"], all)).toMatch(/no longer available/);
    const fewer = new Set([...all].filter((c) => c !== "ST04"));
    expect(selectionProblem(["ST01", "ST02", "ST03", "ST04", "ST05"], fewer)).toMatch(/no longer available/);
  });

  it("refuses repeats unless they are allowed", () => {
    const twice = ["ST01", "ST01", "ST03", "ST04", "ST05"];
    expect(selectionProblem(twice, all, false)).toMatch(/different design/);
    expect(selectionProblem(twice, all, true)).toBeNull();
    expect(selectionProblem(["ST01", "ST01", "ST01", "ST01", "ST01"], all, true)).toBeNull();
  });

  it("sorts a selection so the same mix in any order is the same pack", () => {
    expect(normalizeSelection(["ST09", "ST01", "ST03"])).toEqual(["ST01", "ST03", "ST09"]);
  });

  it("describes a pack with counts only for repeats", () => {
    expect(describeSelection(["ST09", "ST01", "ST03", "ST01", "ST02"])).toBe("ST01 x2, ST02, ST03, ST09");
    expect(describeSelection(null)).toBe("");
  });

  it("describes an order line with stickers in place of a size", () => {
    expect(describeItem({ name: "Sticker Pack", size: "One size", quantity: 2, selection: ["ST02", "ST01", "ST03", "ST04", "ST05"] })).toBe("2 x Sticker Pack (Stickers: ST01, ST02, ST03, ST04, ST05)");
    expect(describeItem({ name: "Tee", size: "M", quantity: 1, selection: null })).toBe("1 x Tee (Size: M)");
  });
});

import { SINGLE_STICKERS_ON_SALE, SINGLE_STICKER_NOTICE, isSingleStickerSlug, singleStickerLines } from "./sticker-pack";

describe("single stickers are off", () => {
  it("is switched off", () => {
    expect(SINGLE_STICKERS_ON_SALE).toBe(false);
  });
  it("spots single sticker cart lines, not the pack, sheets or other products", () => {
    expect(isSingleStickerSlug("sticker-01")).toBe(true);
    expect(isSingleStickerSlug("sticker-19")).toBe(true);
    expect(isSingleStickerSlug("sticker-pack")).toBe(false);
    expect(isSingleStickerSlug("sheet-mini-mix")).toBe(false);
    expect(isSingleStickerSlug("pin-01")).toBe(false);
    const cart = [{ slug: "tshirt-design-a" }, { slug: "sticker-03" }, { slug: "sheet-start-squad" }];
    expect(singleStickerLines(cart)).toEqual([{ slug: "sticker-03" }]);
    expect(singleStickerLines(cart, true)).toEqual([]);
  });
  it("tells the buyer what to do", () => {
    expect(SINGLE_STICKER_NOTICE).toMatch(/remove/i);
    expect(SINGLE_STICKER_NOTICE).toMatch(/sheets/i);
  });
});
