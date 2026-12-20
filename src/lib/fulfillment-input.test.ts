import { describe, expect, it } from "vitest";
import { manilaToday, parseBulkTracking, parseDeliveryDate, parseRecordsEdit, parseStepForm, parseTrackingLink, trackingFieldName } from "./fulfillment-input";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
// 2026-12-20 23:30 Manila is still the 20th, though UTC is already 15:30 of it; 00:30 Manila on the 21st is 16:30 UTC on the 20th.
const now = new Date("2026-12-20T15:30:00Z");

describe("delivery date", () => {
  it("uses Manila time for today", () => {
    expect(manilaToday(now)).toBe("2026-12-20");
    expect(manilaToday(new Date("2026-12-20T16:30:00Z"))).toBe("2026-12-21");
  });
  it("accepts today and the past, refuses the future, blanks and made-up dates", () => {
    expect(parseDeliveryDate("2026-12-20", now).ok).toBe(true);
    expect(parseDeliveryDate("2026-12-01", now).ok).toBe(true);
    expect(parseDeliveryDate("2026-12-21", now).ok).toBe(false);
    expect(parseDeliveryDate("", now).ok).toBe(false);
    expect(parseDeliveryDate("2026-02-30", now).ok).toBe(false);
    expect(parseDeliveryDate("20/12/2026", now).ok).toBe(false);
  });
});

describe("tracking link", () => {
  it("allows none, or https only", () => {
    expect(parseTrackingLink("")).toEqual({ ok: true, value: null });
    expect(parseTrackingLink(" https://jt.example/t/1 ")).toEqual({ ok: true, value: "https://jt.example/t/1" });
    for (const bad of ["http://x.example", "javascript:alert(1)", "https://", "jt.example", "https://a b"]) expect(parseTrackingLink(bad).ok).toBe(false);
  });
});

describe("single order step forms", () => {
  it("production: batch optional", () => {
    expect(parseStepForm("in_production", form({ note: " hi " }), now)).toEqual({ ok: true, value: { details: {}, note: "hi" } });
    expect(parseStepForm("in_production", form({ productionBatch: " Batch  2 " }), now)).toMatchObject({ ok: true, value: { details: { productionBatch: "Batch 2" } } });
  });
  it("shipping: courier and number required, link optional", () => {
    expect(parseStepForm("out_for_shipping", form({ trackingNumber: "A1" }), now)).toMatchObject({ ok: false, message: "Choose the courier." });
    expect(parseStepForm("out_for_shipping", form({ courier: "LBC" }), now)).toMatchObject({ ok: false, message: "Add the tracking number." });
    expect(parseStepForm("out_for_shipping", form({ courier: "DHL", trackingNumber: "A1" }), now).ok).toBe(false);
    expect(parseStepForm("out_for_shipping", form({ courier: "LBC", trackingNumber: "A1", trackingLink: "http://x" }), now).ok).toBe(false);
    expect(parseStepForm("out_for_shipping", form({ courier: "LBC", trackingNumber: "A1" }), now)).toMatchObject({ ok: true, value: { details: { courier: "LBC", trackingNumber: "A1", trackingLink: null } } });
  });
  it("delivery: note and a date that is not in the future", () => {
    expect(parseStepForm("received_successfully", form({ deliveredAt: "2026-12-20" }), now).ok).toBe(false);
    expect(parseStepForm("received_successfully", form({ deliveryNote: "Rider text", deliveredAt: "2026-12-25" }), now).ok).toBe(false);
    const ok = parseStepForm("received_successfully", form({ deliveryNote: "Rider text", deliveredAt: "2026-12-20" }), now);
    expect(ok).toMatchObject({ ok: true, value: { details: { deliveryNote: "Rider text" } } });
  });
  it("refuses other steps", () => {
    expect(parseStepForm("canceled", form({}), now).ok).toBe(false);
  });
});

describe("fixing records", () => {
  it("in production only reads the batch", () => {
    expect(parseRecordsEdit(false, form({ productionBatch: "B3", courier: "xx" }))).toEqual({ ok: true, value: { productionBatch: "B3" } });
  });
  it("after shipping validates the same way", () => {
    expect(parseRecordsEdit(true, form({ courier: "J&T", trackingNumber: "" })).ok).toBe(false);
    expect(parseRecordsEdit(true, form({ courier: "J&T", trackingNumber: "N1", trackingLink: "ftp://x" })).ok).toBe(false);
    expect(parseRecordsEdit(true, form({ courier: "J&T", trackingNumber: "N1", productionBatch: "" }))).toEqual({ ok: true, value: { productionBatch: null, courier: "J&T", trackingNumber: "N1", trackingLink: null } });
  });
});

describe("bulk tracking numbers", () => {
  it("reads one number per selected order and leaves blanks empty", () => {
    const f = form({ [trackingFieldName("a")]: " AB  12 ", [trackingFieldName("b")]: "  ", [trackingFieldName("zzz")]: "ignored" });
    const m = parseBulkTracking(f, ["a", "b", "c"]);
    expect([...m]).toEqual([["a", "AB 12"], ["b", ""], ["c", ""]]);
  });
});
