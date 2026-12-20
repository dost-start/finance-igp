import { formatPeso } from "../../money";
import { describeItem } from "../../sticker-pack";
import { footer, type EmailContent, type EmailItem } from "./shared";

export const SUBMISSION_REFERENCE_NOTE = "Use this reference if you have questions before your payment is verified. It is not your Order ID and cannot be used for tracking.";

export type Email1Data = {
  submissionReference?: string;
  buyerName: string;
  items: EmailItem[];
  totalCentavos: number;
  universityAddress: string;
  homeAddress: string; // the written address, or the Maps link on older orders (src/lib/address.ts)
  homeLandmark: string;
};

export function renderEmail1(d: Email1Data, ticketUrl: string | null): EmailContent {
  const lines = d.items.map((i) => `- ${describeItem(i)}`).join("\n");
  const text = [
    `Hello ${d.buyerName},`,
    "",
    "Thank you for placing an order with START: COLLECTIONS. Your purchase generates support for START-DOST and connects you with DOST technoscholars across the Philippines.",
    "",
    "We received your order submission. Our finance team is verifying your payment. Your Order ID will be sent once your payment has been finalized by the Finance Team.",
    "",
    ...(d.submissionReference ? [`Submission Reference: ${d.submissionReference}`, SUBMISSION_REFERENCE_NOTE, ""] : []),
    "Order Summary",
    lines,
    `Total Amount Due: ${formatPeso(d.totalCentavos)}`,
    `University/College Address: ${d.universityAddress}`,
    `Home Address: ${d.homeAddress}`,
    `Landmark: ${d.homeLandmark}`,
    "",
    "Our finance team reviews payment submissions within 24-48 hours. You will receive a confirmation email with your Order ID and tracking link after finance verifies your payment.",
    "",
    "Best regards,",
    "START: COLLECTIONS Team",
    "",
    "--",
    footer(ticketUrl),
  ].join("\n");
  return { subject: "START: COLLECTIONS Order Received - Payment Pending Verification", text };
}
