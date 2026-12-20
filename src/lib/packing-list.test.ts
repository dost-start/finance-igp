import { describe, expect, it } from "vitest";
import { packingStatuses, packingTotals, parsePackingFilters } from "./packing-list";

describe("packing list filters", () => {
  it("defaults to Payment Confirmed and In Production", () => {
    const f = parsePackingFilters({});
    expect(f).toEqual({ status: "both", batch: null });
    expect(packingStatuses(f)).toEqual(["payment_confirmation", "in_production"]);
  });
  it("reads a valid status and batch, and ignores anything else", () => {
    expect(packingStatuses(parsePackingFilters({ status: "in_production" }))).toEqual(["in_production"]);
    expect(parsePackingFilters({ status: "canceled" }).status).toBe("both");
    expect(parsePackingFilters({ batch: ["  Batch  2 ", "x"] }).batch).toBe("Batch 2");
    expect(parsePackingFilters({ batch: "x".repeat(61) }).batch).toBeNull();
    expect(parsePackingFilters({ batch: "a\nb" }).batch).toBe("a b");
    expect(parsePackingFilters({ batch: "" }).batch).toBeNull();
  });
});

describe("packing totals", () => {
  it("adds quantities per product and size across orders", () => {
    const rows = packingTotals([
      { items: [{ code: null, name: "Tee", size: "M", quantity: 2 }, { code: "PK01", name: "Sticker Pack", size: "One size", quantity: 1, selection: ["ST01"] }] },
      { items: [{ code: null, name: "Tee", size: "M", quantity: 1 }, { code: null, name: "Tee", size: "L", quantity: 4 }] },
    ]);
    expect(rows).toEqual([
      { code: "PK01", name: "Sticker Pack", size: "One size", quantity: 1 },
      { code: null, name: "Tee", size: "L", quantity: 4 },
      { code: null, name: "Tee", size: "M", quantity: 3 },
    ]);
  });
  it("is empty with no orders", () => {
    expect(packingTotals([])).toEqual([]);
  });
});
