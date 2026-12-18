import { describe, expect, it } from "vitest";
import { MAX_LINES, MAX_QTY, addItem, cartCount, cartTotal, parseCart, removeItem, setQuantity, type CartItem } from "./cart";

const shirtM: CartItem = { productId: "p1", slug: "tshirt-design-a", name: "T-Shirt", unitPriceCentavos: 45000, image: "/x.svg", size: "M", quantity: 1 };
const shirtL: CartItem = { ...shirtM, size: "L" };
const sticker: CartItem = { productId: "p2", slug: "sticker-01", name: "Sticker", unitPriceCentavos: 3000, image: "/y.svg", size: "One size", quantity: 2 };
const key = (i: CartItem) => ({ productId: i.productId, size: i.size });

describe("cart", () => {
  it("merges the same product and size, keeps different sizes apart", () => {
    let c = addItem([], shirtM);
    c = addItem(c, shirtM);
    c = addItem(c, shirtL);
    expect(c).toHaveLength(2);
    expect(c.find((i) => i.size === "M")?.quantity).toBe(2);
  });
  it("caps quantity and line count", () => {
    expect(addItem([{ ...shirtM, quantity: MAX_QTY }], shirtM)[0].quantity).toBe(MAX_QTY);
    expect(setQuantity([shirtM], key(shirtM), 999)[0].quantity).toBe(MAX_QTY);
    const full = Array.from({ length: MAX_LINES }, (_, n) => ({ ...shirtM, productId: `p${n}` }));
    expect(addItem(full, { ...shirtM, productId: "extra" })).toHaveLength(MAX_LINES);
  });
  it("removes a line when quantity drops below 1", () => {
    expect(setQuantity([shirtM], key(shirtM), 0)).toEqual([]);
    expect(removeItem([shirtM, sticker], key(sticker))).toEqual([shirtM]);
  });
  it("totals and counts in integer centavos", () => {
    const c = [{ ...shirtM, quantity: 2 }, sticker];
    expect(cartTotal(c)).toBe(2 * 45000 + 2 * 3000);
    expect(cartCount(c)).toBe(4);
  });
  it("treats bad stored data as an empty cart", () => {
    expect(parseCart(null)).toEqual([]);
    expect(parseCart("not json")).toEqual([]);
    expect(parseCart(JSON.stringify([{ productId: "p1" }]))).toEqual([]);
    expect(parseCart(JSON.stringify([{ ...shirtM, quantity: 500 }]))).toEqual([]);
    expect(parseCart(JSON.stringify([shirtM]))).toEqual([shirtM]);
  });
});

describe("add results", () => {
  it("says added, merged, capped or full", async () => {
    const { addItemWithResult } = await import("./cart");
    expect(addItemWithResult([], shirtM).outcome).toBe("added");
    expect(addItemWithResult([shirtM], shirtM).outcome).toBe("merged");
    const capped = addItemWithResult([{ ...shirtM, quantity: MAX_QTY - 1 }], { ...shirtM, quantity: 3 });
    expect(capped.outcome).toBe("capped");
    expect(capped.addedQuantity).toBe(1);
    expect(addItemWithResult([{ ...shirtM, quantity: MAX_QTY }], shirtM).addedQuantity).toBe(0);
    const full = Array.from({ length: MAX_LINES }, (_, n) => ({ ...shirtM, productId: `p${n}` }));
    const r = addItemWithResult(full, { ...shirtM, productId: "extra" });
    expect(r.outcome).toBe("full");
    expect(r.cart).toBe(full);
  });
  it("keeps two different sticker mixes apart and merges the same mix in any order", async () => {
    const { addItemWithResult } = await import("./cart");
    const pack: CartItem = { productId: "pk", slug: "sticker-pack", name: "Pack", unitPriceCentavos: 12500, size: "One size", quantity: 1, selection: ["ST01", "ST02", "ST03", "ST04", "ST05"] };
    let c = addItemWithResult([], pack).cart;
    c = addItemWithResult(c, { ...pack, selection: ["ST05", "ST04", "ST03", "ST02", "ST01"] }).cart;
    expect(c).toHaveLength(1);
    expect(c[0].quantity).toBe(2);
    c = addItemWithResult(c, { ...pack, selection: ["ST06", "ST07", "ST08", "ST09", "ST10"] }).cart;
    expect(c).toHaveLength(2);
    expect(cartCount(c)).toBe(3);
    expect(removeItem(c, { productId: "pk", size: "One size", selection: ["ST10", "ST09", "ST08", "ST07", "ST06"] })).toHaveLength(1);
  });
});

describe("undo and typed quantity", () => {
  it("restores a removed line at its old place, once", async () => {
    const { restoreItem } = await import("./cart");
    const a = { ...shirtM, productId: "a" };
    const b = { ...shirtM, productId: "b", quantity: 3 };
    const c = { ...shirtM, productId: "c" };
    const left = removeItem([a, b, c], b);
    const back = restoreItem(left, b, 1);
    expect(back.map((i) => i.productId)).toEqual(["a", "b", "c"]);
    expect(back[1].quantity).toBe(3);
    expect(restoreItem(back, b, 1)).toBe(back);
    expect(restoreItem(left, b, 99).map((i) => i.productId)).toEqual(["a", "c", "b"]);
  });
  it("does not restore into a full cart", async () => {
    const { restoreItem } = await import("./cart");
    const full = Array.from({ length: MAX_LINES }, (_, n) => ({ ...shirtM, productId: `p${n}` }));
    expect(restoreItem(full, { ...shirtM, productId: "x" }, 0)).toBe(full);
  });
  it("clamps typed quantities and flags the ones over the limit", async () => {
    const { clampQuantity } = await import("./cart");
    expect(clampQuantity("999")).toEqual({ value: MAX_QTY, over: true });
    expect(clampQuantity(String(MAX_QTY))).toEqual({ value: MAX_QTY, over: false });
    expect(clampQuantity("")).toEqual({ value: 1, over: false });
    expect(clampQuantity("0")).toEqual({ value: 1, over: false });
    expect(clampQuantity("4a")).toEqual({ value: 4, over: false });
  });
});
