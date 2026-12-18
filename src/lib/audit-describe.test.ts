import { describe, expect, it } from "vitest";
import { auditChanges } from "./audit";

describe("auditChanges", () => {
  it("lists old and new values for a product edit", () => {
    const before = { name: "Tee", priceCentavos: 45000, active: false, sizes: [{ size: "S", available: true }], images: [{ url: "a" }] };
    const after = { name: "Tee 2", priceCentavos: 50000, active: true, sizes: [{ size: "S", available: false }, { size: "M", available: true }], images: [{ url: "a" }, { url: "b" }], changed: ["x"] };
    expect(auditChanges("product.update", before, after)).toEqual([
      { label: "Name", from: "Tee", to: "Tee 2" },
      { label: "Price", from: "₱450", to: "₱500" },
      { label: "On sale", from: "No", to: "Yes" },
      { label: "Sizes", from: "S", to: "S (sold out), M" },
      { label: "Photos", from: "1 photo", to: "2 photos" },
    ]);
  });
  it("skips unchanged fields and old rows without values", () => {
    expect(auditChanges("product.update", { name: "Tee" }, { name: "Tee", changed: ["price"] })).toEqual([]);
    expect(auditChanges("product.update", null, null)).toEqual([]);
  });
  it("shows the store before and after", () => {
    expect(auditChanges("store.lock", { locked: false }, { locked: true })).toEqual([{ label: "Store", from: "Open", to: "Locked" }]);
    expect(auditChanges("store.unlock", { locked: true }, { locked: false })).toEqual([{ label: "Store", from: "Locked", to: "Open" }]);
  });
  it("returns nothing for other actions", () => {
    expect(auditChanges("payment.confirm", { status: "pending_payment" }, { status: "payment_confirmation" })).toEqual([]);
  });
});
