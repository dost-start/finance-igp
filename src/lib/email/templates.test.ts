import { describe, expect, it } from "vitest";
import { renderEmail1, ticketFormUrl } from "./templates";

const data = {
  buyerName: "Juan Dela Cruz",
  items: [{ name: "START T-Shirt, Design A", size: "M", quantity: 2 }],
  totalCentavos: 99000,
  universityAddress: "Quezon City",
  homeAddress: "https://maps.app.goo.gl/x",
  homeLandmark: "Near the chapel",
};

describe("Email 1 (order received)", () => {
  const { subject, text } = renderEmail1(data, "https://forms.example/ticket");

  it("matches the approved wording and shows the amount due", () => {
    expect(subject).toBe("START: COLLECTIONS Order Received - Payment Pending Verification");
    expect(text).toContain("Hello Juan Dela Cruz,");
    expect(text).toContain("Total Amount Due: ₱990");
    expect(text).toContain("- 2 x START T-Shirt, Design A (Size: M)");
    expect(text).toContain("Your Order ID will be sent once your payment has been finalized by the Finance Team.");
  });
  it("never contains an Order ID, a shipping fee or a delivery method line", () => {
    expect(text).not.toMatch(/R\d{8}/);
    expect(text).not.toMatch(/Order ID:/i);
    expect(text).not.toMatch(/Shipping Fee|Method of Delivery/i);
  });
  it("is clearly no-reply and points to the ticket form", () => {
    expect(text).toContain("no-reply address. Please do not reply.");
    expect(text).toContain("https://forms.example/ticket");
  });
  it("lists a sticker pack's picked stickers in place of a size", () => {
    const pack = renderEmail1({ ...data, items: [{ name: "START Mix & Match Sticker Pack", size: "One size", quantity: 1, selection: ["ST09", "ST01", "ST03", "ST04", "ST05"] }] }, null).text;
    expect(pack).toContain("- 1 x START Mix & Match Sticker Pack (Stickers: ST01, ST03, ST04, ST05, ST09)");
  });
  it("still reads well while the ticket form link is missing", () => {
    expect(renderEmail1(data, null).text).toContain("merch ticket form (link coming soon)");
    expect(ticketFormUrl({ MERCH_TICKET_FORM_URL: "" })).toBeNull();
  });
});

import { REJECT_REASONS, formatManila, rejectionDeadline, renderEmail2, renderEmail9 } from "./templates";

describe("Email 2 (payment confirmation)", () => {
  const { subject, text } = renderEmail2(
    { buyerName: "Juan", orderId: "R13000001", trackingUrl: "https://shop.example/track/abc", contactLast4: "4567", items: data.items, totalCentavos: 99000 },
    "https://forms.example/ticket",
  );
  it("shows the Order ID, the tracking link and the verified total", () => {
    expect(subject).toBe("START: COLLECTIONS Payment Confirmed - Order ID R13000001");
    expect(text).toContain("Order ID: R13000001");
    expect(text).toContain("Tracking Link: https://shop.example/track/abc");
    expect(text).toContain("Total Verified: ₱990");
    expect(text).toContain("last 4 digits of your contact number");
  });
  it("prints the last 4 digits so the buyer can keep them", () => {
    expect(text).toContain("Tracking Code (last 4 digits of your contact number): 4567");
  });
  it("is no-reply", () => {
    expect(text).toContain("no-reply address. Please do not reply.");
  });
});

describe("Email 9 (payment rejected)", () => {
  const from = new Date("2026-11-13T02:00:00Z");
  const { subject, text } = renderEmail9({ buyerName: "Juan", reason: "Incorrect amount", deadline: rejectionDeadline(from, 48) }, "https://forms.example/ticket");
  it("states the reason and links the ticket form, without an Order ID", () => {
    expect(subject).toBe("[Action Required] START: COLLECTIONS - Payment Rejected");
    expect(text).toContain("Reason for Rejection: Incorrect amount");
    expect(text).toContain("Merch Ticket Form Link: https://forms.example/ticket");
    expect(text).not.toMatch(/R\d{8}/);
  });
  it("computes the deadline 48 hours later in Manila time", () => {
    expect(formatManila(rejectionDeadline(from, 48))).toContain("November 15, 2026");
    expect(text).toContain("Submission Deadline: November 15, 2026");
  });
  it("offers exactly the three agreed reasons", () => {
    expect(REJECT_REASONS).toEqual(["Unreadable receipt", "Incorrect amount", "Invalid reference number"]);
  });
});

import { STATUS_EMAIL_STATUSES, cleanNote, isStatusEmailStatus, renderStatusEmail, statusEmailConfig } from "./templates";

describe("Emails 3 to 8 (status updates)", () => {
  const base = {
    buyerName: "Juan Dela Cruz",
    orderId: "R13000001",
    totalCentavos: 99000,
    universityAddress: "Quezon City",
    homeAddress: "https://maps.app.goo.gl/x",
    homeLandmark: "Near the chapel",
    at: new Date("2026-11-13T02:00:00Z"),
  };
  const config = { siteUrl: "https://shop.example", refundTimeframe: "5 to 7 business days" };
  const form = "https://forms.example/ticket";
  const render = (s: (typeof STATUS_EMAIL_STATUSES)[number], note?: string) => renderStatusEmail(s, { ...base, note }, form, config);

  it("covers exactly the six statuses after confirmation, each with its own template name", () => {
    expect(STATUS_EMAIL_STATUSES).toEqual(["in_production", "out_for_shipping", "received_successfully", "canceled", "refund_in_process", "refund_successful"]);
    expect(STATUS_EMAIL_STATUSES.map((s) => render(s).template)).toEqual(["3-in-production", "4-out-for-shipping", "5-order-delivered", "6-canceled", "7-refund-in-process", "8-refund-successful"]);
    expect(isStatusEmailStatus("in_production")).toBe(true);
    expect(isStatusEmailStatus("payment_confirmation")).toBe(false);
  });

  it("uses the approved subjects", () => {
    expect(render("in_production").content.subject).toBe("START: COLLECTIONS - In Production");
    expect(render("out_for_shipping").content.subject).toBe("START: COLLECTIONS - Out for Shipping");
    expect(render("received_successfully").content.subject).toBe("Order Delivered: Thank You for Supporting START: COLLECTIONS");
    expect(render("canceled").content.subject).toBe("START: COLLECTIONS - Order Canceled");
    expect(render("refund_in_process").content.subject).toBe("START: COLLECTIONS - Refund in Process");
    expect(render("refund_successful").content.subject).toBe("START: COLLECTIONS - Refund Successful");
  });

  it("names the buyer and the Order ID in every email and stays no-reply", () => {
    for (const s of STATUS_EMAIL_STATUSES) {
      const { text } = render(s).content;
      expect(text).toContain("Hello Juan Dela Cruz,");
      expect(text).toContain("Order ID: R13000001");
      expect(text).toContain("no-reply address. Please do not reply.");
      expect(text).toContain(form);
    }
  });

  it("puts finance's note on its own line when given, and leaves no gap when not", () => {
    expect(render("in_production", "Batch 2 of 3").content.text).toContain("\nNote from finance: Batch 2 of 3\n");
    const none = render("in_production").content.text;
    expect(none).not.toContain("Note from finance");
    expect(none).not.toContain("undefined");
    expect(none).not.toMatch(/\{\{/);
  });

  it("links to the tracking page rather than a personal link", () => {
    expect(render("in_production").content.text).toContain("https://shop.example/track");
    expect(render("out_for_shipping").content.text).toContain("https://shop.example/track");
  });

  it("shows the delivery details in the shipping email", () => {
    const { text } = render("out_for_shipping").content;
    expect(text).toContain("Delivery Address: Quezon City");
    expect(text).toContain("https://maps.app.goo.gl/x");
    expect(text).toContain("Near the chapel");
  });

  describe("fulfillment details", () => {
    const items = [
      { name: "Tee", size: "M", quantity: 2 },
      { name: "Sticker Pack", size: "One size", quantity: 1, selection: ["ST02", "ST01", "ST03", "ST04", "ST05"] },
    ];
    const full = { ...base, items, productionBatch: "Batch 2", courier: "J&T", trackingNumber: "JT123", trackingLink: "https://jt.example/t/JT123" };
    const run = (s: (typeof STATUS_EMAIL_STATUSES)[number], d: object) => renderStatusEmail(s, d as typeof base, form, config).content.text;

    it("email 3 lists the items and the batch only when set", () => {
      const t = run("in_production", full);
      expect(t).toContain("Our team started production on these items from your START: COLLECTIONS order:\n- 2 x Tee (Size: M)\n- 1 x Sticker Pack (Stickers: ST01, ST02, ST03, ST04, ST05)\n");
      expect(t).toContain("Order Status: In Production\nProduction Batch: Batch 2\n");
      expect(run("in_production", { ...full, productionBatch: null })).not.toContain("Production Batch");
    });
    it("email 3 keeps the old sentence when there are no items", () => {
      expect(run("in_production", base)).toContain("Our team started production on your START: COLLECTIONS order.");
      expect(run("in_production", { ...base, items: [] })).not.toContain("these items");
    });
    it("email 4 shows courier, number, link and items, leaving out what is missing", () => {
      const t = run("out_for_shipping", full);
      expect(t).toContain("Order ID: R13000001\nCourier: J&T\nTracking Number: JT123\nCourier Tracking Link: https://jt.example/t/JT123\n");
      expect(t).toContain("Items Sent:\n- 2 x Tee (Size: M)");
      const old = run("out_for_shipping", base);
      for (const w of ["Courier:", "Tracking Number:", "Courier Tracking Link:", "Items Sent:", "undefined", "null"]) expect(old).not.toContain(w);
      expect(run("out_for_shipping", { ...full, trackingLink: null })).not.toContain("Courier Tracking Link");
    });
    it("email 5 has the new help line and never the delivery note", () => {
      const t = run("received_successfully", { ...full, deliveryNote: "Rider photo", deliveredAt: new Date() });
      expect(t).toContain(`Is an item missing or incorrect? Report it through the merch ticket form within 2 days, with your Order ID: ${form}`);
      expect(t).not.toContain("Rider photo");
    });
  });

  it("uses the note as the cancellation reason, with a fallback", () => {
    expect(render("canceled", "Out of stock").content.text).toContain("Reason for Cancellation: Out of stock");
    expect(render("canceled").content.text).toContain("Reason for Cancellation: Canceled by the finance team");
    expect(render("canceled").content.text).toContain("https://shop.example");
  });

  it("states the refund amount and the fixed timeframe", () => {
    const e7 = render("refund_in_process").content.text;
    expect(e7).toContain("Refund Amount: ₱990");
    expect(e7).toContain("Refund Timeframe: 5 to 7 business days");
    expect(render("refund_successful").content.text).toContain("Amount Sent: ₱990");
    expect(render("refund_successful").content.text).toContain("Date Sent: November 13, 2026");
  });

  it("falls back gracefully while the ticket form link is missing", () => {
    const { text } = renderStatusEmail("received_successfully", base, null, config).content;
    expect(text).toContain("merch ticket form link will be added soon");
    expect(text).toContain("link coming soon");
  });

  it("reads config from the environment, with finance's refund timeframe as the setting's value", () => {
    expect(statusEmailConfig({ NEXT_PUBLIC_SITE_URL: "https://x.example/" })).toEqual({ siteUrl: "https://x.example", refundTimeframe: "5 to 7 business days" });
    expect(statusEmailConfig({ REFUND_TIMEFRAME: "3 business days" }).refundTimeframe).toBe("3 business days");
  });

  it("tidies a note: one paragraph, 300 characters at most, empty becomes nothing", () => {
    expect(cleanNote("  hello \n\n  world  ")).toBe("hello world");
    expect(cleanNote("x".repeat(500))).toHaveLength(300);
    expect(cleanNote("   ")).toBeNull();
    expect(cleanNote(null)).toBeNull();
  });
});

describe("STATUS_TEMPLATE", () => {
  it("matches the template each status email renders with", async () => {
    const { STATUS_EMAIL_STATUSES, STATUS_TEMPLATE, renderStatusEmail } = await import("./templates");
    for (const status of STATUS_EMAIL_STATUSES) {
      const { template } = renderStatusEmail(
        status,
        { buyerName: "A", orderId: "R13000001", totalCentavos: 100, universityAddress: "U", homeAddress: "H", homeLandmark: "", note: null, at: new Date() },
        null,
        { siteUrl: "https://example.com", refundTimeframe: "5 days" },
      );
      expect(STATUS_TEMPLATE[status]).toBe(template);
    }
  });
});

describe("1.2.0 payment emails", () => {
  const base = {
    buyerName: "Juan",
    orderId: "R13000001",
    submissionReference: "SR-1A2B3C4D",
    totalCentavos: 99000,
    universityAddress: "QC",
    homeAddress: "x",
    homeLandmark: "y",
    at: new Date("2026-12-20T04:00:00Z"),
  };
  const config = { siteUrl: "https://shop.example", refundTimeframe: "5 to 7 business days" };
  const form = "https://forms.example/ticket";
  const render = (s: Parameters<typeof renderStatusEmail>[0], extra: object = {}) => renderStatusEmail(s, { ...base, ...extra }, form, config).content;

  it("Email 1 shows the Submission Reference above the summary, never an Order ID", () => {
    const { text } = renderEmail1({ ...data, submissionReference: "SR-1A2B3C4D" }, form);
    expect(text.indexOf("Submission Reference: SR-1A2B3C4D")).toBeGreaterThan(-1);
    expect(text.indexOf("Submission Reference")).toBeLessThan(text.indexOf("Order Summary"));
    expect(text).toContain("Use this reference if you have questions before your payment is verified. It is not your Order ID and cannot be used for tracking.");
    expect(text).not.toMatch(/Order ID:/i);
  });

  it("Email 9 shows the reference, the new step 2 and the no-second-payment line", () => {
    const { text } = renderEmail9({ buyerName: "Juan", submissionReference: "SR-1A2B3C4D", reason: "Unreadable receipt", deadline: new Date() }, form);
    expect(text.indexOf("Submission Reference: SR-1A2B3C4D")).toBeLessThan(text.indexOf("Reason for Rejection"));
    expect(text).toContain("2. Enter your Submission Reference, and the full name, email address, and contact number from your order.");
    expect(text).toContain("Please do not send a second payment unless our finance team asks you to.");
  });

  it("Email 6 with money received keeps the Order ID and the new step 1", () => {
    const { text } = render("canceled", { amountReceivedCentavos: 99000, note: "Out of stock" });
    expect(text).toContain("Order ID: R13000001");
    expect(text).toContain("1. Our finance team will review your payment record and the amount to be refunded, then send a separate email with your refund details.");
  });

  it("Email 6 canceled before confirmation prints the Submission Reference, not the Order ID", () => {
    const { text } = render("canceled", { amountReceivedCentavos: 99000, orderIdKnown: false, note: "Out of stock" });
    expect(text).toContain("Submission Reference: SR-1A2B3C4D");
    expect(text).not.toContain("R13000001");
    expect(text).toContain("with your Submission Reference: ");
  });

  it("Email 6 with no money received has no Order ID and no refund wording", () => {
    const { subject, text } = render("canceled", { amountReceivedCentavos: 0, note: "Never paid" });
    expect(subject).toBe("START: COLLECTIONS - Order Canceled");
    expect(text).toContain("Your START: COLLECTIONS order was canceled.");
    expect(text).toContain("Submission Reference: SR-1A2B3C4D");
    expect(text).toContain("Reason for Cancellation: Never paid");
    expect(text).toContain(`We have no record of a payment received for this order. If you did send a payment, contact us through the merch ticket form with your Submission Reference and receipt: ${form}`);
    expect(text).toContain("You can place a new order any time at https://shop.example.");
    expect(text).not.toContain("R13000001");
    expect(text).not.toMatch(/Order ID|refund/i);
  });

  it("Email 7 shows the approved amount and why it is lower", () => {
    const lower = render("refund_in_process", { amountReceivedCentavos: 99000, refundCentavos: 90000, refundReason: "Shipping kept" }).text;
    expect(lower).toContain("Refund Amount: ₱900");
    expect(lower).toContain("Reason for Adjusted Amount: Shipping kept");
    const full = render("refund_in_process", { amountReceivedCentavos: 99000, refundCentavos: 99000 }).text;
    expect(full).toContain("Refund Amount: ₱990");
    expect(full).not.toContain("Adjusted");
  });

  it("Email 7 on an order from before amounts were asked compares with the order total", () => {
    const text = render("refund_in_process", { amountReceivedCentavos: null, refundCentavos: 50000, refundReason: "Partial" }).text;
    expect(text).toContain("Reason for Adjusted Amount: Partial");
  });

  it("Email 8 shows amount sent, payout reference and the recorded date", () => {
    const { text } = render("refund_successful", { refundCentavos: 90000, payoutReference: "GC-9981", refundedAt: new Date("2026-12-18T00:00:00+08:00") });
    expect(text).toContain("Amount Sent: ₱900");
    expect(text.indexOf("Payout Reference: GC-9981")).toBe(text.indexOf("Amount Sent") + "Amount Sent: ₱900\n".length);
    expect(text).toContain("Date Sent: December 18, 2026");
  });
});
