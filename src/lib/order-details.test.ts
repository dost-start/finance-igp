import { describe, expect, it } from "vitest";
import { detailsProblem } from "./order-details";

const total = { totalCentavos: 45000 };

describe("what each status needs", () => {
  it("shipping needs a known courier and a tracking number; the link is optional but must be https", () => {
    expect(detailsProblem("out_for_shipping", total, null)).toMatch(/courier/);
    expect(detailsProblem("out_for_shipping", { ...total, courier: "Grab", trackingNumber: "1" }, null)).toMatch(/courier/);
    expect(detailsProblem("out_for_shipping", { ...total, courier: "LBC", trackingNumber: " " }, null)).toMatch(/tracking number/);
    expect(detailsProblem("out_for_shipping", { ...total, courier: "J&T", trackingNumber: "JT1" }, null)).toBeNull();
    expect(detailsProblem("out_for_shipping", { ...total, courier: "J&T", trackingNumber: "JT1", trackingLink: "javascript:alert(1)" }, null)).toMatch(/https/);
  });
  it("delivery needs a note and a date", () => {
    expect(detailsProblem("received_successfully", { ...total, deliveryNote: "Buyer replied" }, null)).toMatch(/date/);
    expect(detailsProblem("received_successfully", { ...total, deliveryNote: "Buyer replied", deliveredAt: new Date() }, null)).toBeNull();
  });
  it("canceling needs a reason and an answer about the money, and zero is an answer", () => {
    expect(detailsProblem("canceled", { ...total, amountReceivedCentavos: 0 }, null)).toMatch(/reason/);
    expect(detailsProblem("canceled", total, "Out of stock")).toMatch(/money/);
    expect(detailsProblem("canceled", { ...total, amountReceivedCentavos: 0 }, "Out of stock")).toBeNull();
  });
  it("a refund is at most what came in, and a lower one needs a reason", () => {
    const paid = { ...total, amountReceivedCentavos: 40000 };
    expect(detailsProblem("refund_in_process", { ...paid, refundCentavos: 40000 }, null)).toBeNull();
    expect(detailsProblem("refund_in_process", { ...paid, refundCentavos: 45000 }, null)).toMatch(/more than/);
    expect(detailsProblem("refund_in_process", { ...paid, refundCentavos: 30000 }, null)).toMatch(/lower/);
    expect(detailsProblem("refund_in_process", { ...paid, refundCentavos: 30000, refundReason: "Courier fee" }, null)).toBeNull();
  });
  it("a finished refund needs the amount, the payout reference and the date", () => {
    const d = { ...total, refundCentavos: 45000 };
    expect(detailsProblem("refund_successful", d, null)).toMatch(/payout reference/);
    expect(detailsProblem("refund_successful", { ...d, payoutReference: "P1" }, null)).toMatch(/date/);
    expect(detailsProblem("refund_successful", { ...d, payoutReference: "P1", refundedAt: new Date() }, null)).toBeNull();
  });
});
