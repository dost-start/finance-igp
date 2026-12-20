import { formatPeso } from "../../money";
import { cleanNote, noteLine, statusParts, type RenderedStatusEmail, type StatusEmailConfig, type StatusEmailData } from "./shared";

// Emails 6, 7 and 8.
export type MoneyStatus = "canceled" | "refund_in_process" | "refund_successful";

// orderIdKnown: false when the order was canceled before its payment was confirmed. That buyer was never
// given an Order ID, so the email shows the Submission Reference instead. Defaults to true.
export type MoneyEmailData = StatusEmailData & { orderIdKnown?: boolean };

const idLine = (d: MoneyEmailData): string => (d.orderIdKnown === false && d.submissionReference ? `Submission Reference: ${d.submissionReference}` : `Order ID: ${d.orderId}`);
const idName = (d: MoneyEmailData): string => (d.orderIdKnown === false && d.submissionReference ? "Submission Reference" : "Order ID");

const manilaDay = (date: Date): string => new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "Asia/Manila" }).format(date);

export function renderMoneyEmail(
  status: MoneyStatus,
  d: MoneyEmailData,
  ticketUrl: string | null,
  config: StatusEmailConfig,
): RenderedStatusEmail {
  const { form, when, sign, lines } = statusParts(d, ticketUrl, config);
  const approved = d.refundCentavos ?? d.amountReceivedCentavos ?? d.totalCentavos;
  const ceiling = d.amountReceivedCentavos ?? d.totalCentavos;
  switch (status) {
    case "canceled": {
      if (d.amountReceivedCentavos === 0) {
        return {
          template: "6-canceled",
          content: {
            subject: "START: COLLECTIONS - Order Canceled",
            text: lines([
              `Hello ${d.buyerName},`,
              "",
              "Your START: COLLECTIONS order was canceled.",
              "",
              "Cancellation Notice",
              ...(d.submissionReference ? [`Submission Reference: ${d.submissionReference}`] : []),
              `Reason for Cancellation: ${cleanNote(d.note) ?? "Canceled by the finance team"}`,
              "",
              `We have no record of a payment received for this order. If you did send a payment, contact us through the merch ticket form with your Submission Reference and receipt: ${form}`,
              "",
              `You can place a new order any time at ${config.siteUrl}.`,
              "",
              sign("START: COLLECTIONS Finance Team"),
            ]),
          },
        };
      }
      return {
        template: "6-canceled",
        content: {
          subject: "START: COLLECTIONS - Order Canceled",
          text: lines([
            `Hello ${d.buyerName},`,
            "",
            `Our finance team canceled your ${d.orderIdKnown === false ? "" : "confirmed "}START: COLLECTIONS order.`,
            "",
            "Cancellation Notice",
            idLine(d),
            `Reason for Cancellation: ${cleanNote(d.note) ?? "Canceled by the finance team"}`,
            "",
            "Next Steps",
            "1. Our finance team will review your payment record and the amount to be refunded, then send a separate email with your refund details.",
            `2. Visit ${config.siteUrl} if you want to submit a new START: COLLECTIONS order.`,
            `3. If you have questions about this notice, submit them through the merch ticket form with your ${idName(d)}: ${form}`,
            "",
            "Thank you for your patience and support for the DOST technoscholar network.",
            "",
            sign("START: COLLECTIONS Finance Team"),
          ]),
        },
      };
    }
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
            idLine(d),
            `Refund Amount: ${formatPeso(approved)}`,
            ...(approved < ceiling && d.refundReason?.trim() ? [`Reason for Adjusted Amount: ${cleanNote(d.refundReason)}`] : []),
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
            idLine(d),
            `Amount Sent: ${formatPeso(approved)}`,
            ...(d.payoutReference?.trim() ? [`Payout Reference: ${d.payoutReference.trim()}`] : []),
            `Date Sent: ${d.refundedAt ? manilaDay(d.refundedAt) : when}`,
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
