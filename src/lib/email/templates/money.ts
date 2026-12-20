import { formatPeso } from "../../money";
import { cleanNote, noteLine, statusParts, type RenderedStatusEmail, type StatusEmailConfig, type StatusEmailData } from "./shared";

// Emails 6, 7 and 8.
export type MoneyStatus = "canceled" | "refund_in_process" | "refund_successful";

export function renderMoneyEmail(
  status: MoneyStatus,
  d: StatusEmailData,
  ticketUrl: string | null,
  config: StatusEmailConfig,
): RenderedStatusEmail {
  const { form, when, sign, lines } = statusParts(d, ticketUrl, config);
  switch (status) {
    case "canceled":
      return {
        template: "6-canceled",
        content: {
          subject: "START: COLLECTIONS - Order Canceled",
          text: lines([
            `Hello ${d.buyerName},`,
            "",
            "Our finance team canceled your confirmed START: COLLECTIONS order.",
            "",
            "Cancellation Notice",
            `Order ID: ${d.orderId}`,
            `Reason for Cancellation: ${cleanNote(d.note) ?? "Canceled by the finance team"}`,
            "",
            "Next Steps",
            "1. Our finance team will start your refund process and send a separate email with your refund schedule.",
            `2. Visit ${config.siteUrl} if you want to submit a new START: COLLECTIONS order.`,
            `3. If you have questions about this notice, submit them through the merch ticket form with your Order ID: ${form}`,
            "",
            "Thank you for your patience and support for the DOST technoscholar network.",
            "",
            sign("START: COLLECTIONS Finance Team"),
          ]),
        },
      };
    case "refund_in_process":
      return {
        template: "7-refund-in-process",
        content: {
          subject: "START: COLLECTIONS - Refund in Process",
          text: lines([
            `Hello ${d.buyerName},`,
            "",
            "Our finance team started the refund for your START: COLLECTIONS order.",
            "",
            "Refund Schedule and Details",
            `Order ID: ${d.orderId}`,
            `Refund Amount: ${formatPeso(d.totalCentavos)}`,
            "Refund Destination: the account you provided in the refund form",
            `Refund Timeframe: ${config.refundTimeframe}`,
            noteLine(d.note),
            "",
            "Refund Process from Finance",
            "1. Finance validates your payment record and receiving account details.",
            "2. Finance approves and schedules the payout transfer.",
            "3. Finance sends the funds.",
            "",
            `If you need to update your receiving account details, submit the change through the merch ticket form: ${form}`,
            "",
            sign("START: COLLECTIONS Finance Team"),
          ]),
        },
      };
    case "refund_successful":
      return {
        template: "8-refund-successful",
        content: {
          subject: "START: COLLECTIONS - Refund Successful",
          text: lines([
            `Hello ${d.buyerName},`,
            "",
            "Our finance team sent the refund for your START: COLLECTIONS order.",
            "",
            "Refund Details from Finance",
            `Order ID: ${d.orderId}`,
            `Amount Sent: ${formatPeso(d.totalCentavos)}`,
            `Date Sent: ${when}`,
            noteLine(d.note),
            "",
            "Check your account balance to confirm receipt of the funds. We hope to connect with you again on future START: COLLECTIONS releases.",
            "",
            sign("START: COLLECTIONS Finance Team"),
          ]),
        },
      };
  }
}
