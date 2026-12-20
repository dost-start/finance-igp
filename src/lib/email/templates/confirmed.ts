import { formatPeso } from "../../money";
import { describeItem } from "../../sticker-pack";
import { footer, type EmailContent, type EmailItem } from "./shared";

export type Email2Data = {
  buyerName: string;
  orderId: string;
  trackingUrl: string;
  contactLast4: string;
  items: EmailItem[];
  totalCentavos: number;
};

// Email 2: sent when finance confirms the payment. This is the first time the buyer sees the Order ID.
export function renderEmail2(d: Email2Data, ticketUrl: string | null): EmailContent {
  const lines = d.items.map((i) => `- ${describeItem(i)}`).join("\n");
  const text = [
    `Hello ${d.buyerName},`,
    "",
    "Our finance team verified your payment. Your START: COLLECTIONS order is now confirmed. Your purchase builds your connection to our nationwide network of DOST technoscholars.",
    "",
    "Order Confirmation Details",
    `Order ID: ${d.orderId}`,
    `Tracking Link: ${d.trackingUrl}`,
    `Tracking Code (last 4 digits of your contact number): ${d.contactLast4}`,
    "Items Ordered:",
    lines,
    `Total Verified: ${formatPeso(d.totalCentavos)}`,
    "",
    "Open the tracking link above to check the progress of your order at any time. You can also check your order on our tracking page using your Order ID and the Tracking Code above (the last 4 digits of your contact number). Keep this email so you can find them again. We will send another update when our team starts production.",
    "",
    "Best regards,",
    "START: COLLECTIONS Team",
    "",
    "--",
    footer(ticketUrl),
  ].join("\n");
  return { subject: `START: COLLECTIONS Payment Confirmed - Order ID ${d.orderId}`, text };
}
