import type { OrderStatus } from "@/db/schema";

// What finance must record before an order can reach each status (release 1.2.0). changeStatus checks this against
// the order merged with what the form sent, so the single-order forms and the bulk form follow the same rules.
export type OrderDetails = {
  productionBatch?: string | null;
  courier?: string | null;
  trackingNumber?: string | null;
  trackingLink?: string | null;
  deliveryNote?: string | null;
  deliveredAt?: Date | null;
  amountReceivedCentavos?: number | null;
  refundCentavos?: number | null;
  refundReason?: string | null;
  payoutReference?: string | null;
  refundedAt?: Date | null;
};

export const COURIERS = ["J&T", "LBC"] as const;

const filled = (v: string | null | undefined): boolean => Boolean(v?.trim());

// The most that can be refunded: what came in, or the order total on orders from before anyone was asked.
export const refundCeiling = (amountReceivedCentavos: number | null | undefined, totalCentavos: number): number => amountReceivedCentavos ?? totalCentavos;

// Why the order cannot move to `to` yet, in words for finance, or null when everything needed is there.
export function detailsProblem(to: OrderStatus, d: OrderDetails & { totalCentavos: number }, note: string | null): string | null {
  switch (to) {
    case "out_for_shipping":
      if (!(COURIERS as readonly string[]).includes(d.courier ?? "")) return "Choose the courier.";
      if (!filled(d.trackingNumber)) return "Add the tracking number.";
      if (filled(d.trackingLink) && !/^https:\/\/\S+$/.test(d.trackingLink!.trim())) return "The tracking link must start with https://";
      return null;
    case "received_successfully":
      if (!filled(d.deliveryNote)) return "Add a note on how delivery was confirmed.";
      if (!d.deliveredAt) return "Add the delivery date.";
      return null;
    case "canceled":
      if (!filled(note)) return "Add the reason for canceling. The buyer reads it in the email.";
      if (d.amountReceivedCentavos == null || d.amountReceivedCentavos < 0) return "Say whether any money was received for this order.";
      return null;
    case "refund_in_process":
    case "refund_successful": {
      const most = refundCeiling(d.amountReceivedCentavos, d.totalCentavos);
      if (!d.refundCentavos || d.refundCentavos < 0) return "Add the refund amount.";
      if (d.refundCentavos > most) return "The refund cannot be more than the amount received.";
      if (d.refundCentavos < most && !filled(d.refundReason)) return "Say why the refund is lower than the amount received.";
      if (to === "refund_in_process") return null;
      if (!filled(d.payoutReference)) return "Add the payout reference.";
      if (!d.refundedAt) return "Add the date the refund was sent.";
      return null;
    }
    default:
      return null;
  }
}
