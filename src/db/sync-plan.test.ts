import { describe, expect, it } from "vitest";
import { PRODUCTS, RETIRED_SLUGS } from "./seed-data";
import { planSync, syncedSizes, type LiveRow } from "./sync-plan";

const sz = (...l: string[]) => l.map((size) => ({ size, available: true }));
const live = (over: Partial<LiveRow> & { slug: string }): LiveRow => ({ name: "Old", code: null, productType: "tote", designVariant: null, sortOrder: 0, active: true, sizes: sz("One size"), images: [{ url: "/products/live-photo.webp", kind: "flat" }], ...over });

describe("sync-merch rules", () => {
  it("keeps tote-dark on sale and leaves its live photo alone", () => {
    expect(RETIRED_SLUGS).not.toContain("tote-dark");
    const plan = planSync([live({ slug: "tote-dark", name: "START Tote Bag (dark)" })], PRODUCTS, RETIRED_SLUGS);
    expect(plan.retire).not.toContain("tote-dark");
    const u = plan.update.find((x) => x.slug === "tote-dark")!;
    expect(u.toName).toBe("Together, We START Tote Black");
    expect(u.set.code).toBe("TB02");
    expect(u.set.images).toBeUndefined();
  });

  it("replaces photos only with real .webp photos from the seed", () => {
    const plan = planSync([live({ slug: "tote-light" })], PRODUCTS, []);
    expect(plan.update[0].set.images).toEqual([{ url: "/products/tote-light.webp", kind: "flat" }]);
  });

  it("never changes price or the on/off switch of existing products", () => {
    const plan = planSync([live({ slug: "tote-light", active: false }), live({ slug: "jacket", active: true })], PRODUCTS, []);
    for (const u of plan.update) {
      expect(u.set).not.toHaveProperty("priceCentavos");
      expect(u.set).not.toHaveProperty("active");
    }
  });

  it("adds new products, and the caller switches them off", () => {
    const plan = planSync([], PRODUCTS, []);
    expect(plan.add.length).toBe(PRODUCTS.length);
    expect(plan.add.map((a) => a.seed.slug)).toContain("sheet-mini-mix");
    expect(plan.add.every((a) => a.sortOrder >= 0)).toBe(true);
  });

  it("adds XS to tshirt-design-b, keeping other sizes and their availability", () => {
    const current = [{ size: "S", available: true }, { size: "M", available: false }, { size: "L", available: true }];
    expect(syncedSizes("tshirt-design-b", current)).toEqual([{ size: "XS", available: true }, ...current]);
    expect(syncedSizes("tshirt-design-b", [{ size: "XS", available: false }, ...current])).toBeNull();
    expect(syncedSizes("tshirt-design-a", current)).toBeNull();
    const plan = planSync([live({ slug: "tshirt-design-b", sizes: current })], PRODUCTS, []);
    expect(plan.update[0].set.sizes?.[0].size).toBe("XS");
    expect(plan.update[0].notes.join(" ")).toMatch(/add XS/);
  });

  it("does not touch sizes of other existing products", () => {
    const plan = planSync([live({ slug: "jacket", sizes: sz("S", "M") })], PRODUCTS, []);
    expect(plan.update[0].set.sizes).toBeUndefined();
  });

  it("switches off only retired products that are still on", () => {
    const plan = planSync([live({ slug: "lanyard-dark" }), live({ slug: "sticker-02", active: false })], PRODUCTS, RETIRED_SLUGS);
    expect(plan.retire).toEqual(["lanyard-dark"]);
  });

  it("reports old name and new name for every update", () => {
    const plan = planSync([live({ slug: "tshirt-design-a", name: "START T-Shirt, Design A" })], PRODUCTS, []);
    expect([plan.update[0].fromName, plan.update[0].toName]).toEqual(["START T-Shirt, Design A", "START Mosaic Tee \u2022 Black Stripe"]);
  });
});
