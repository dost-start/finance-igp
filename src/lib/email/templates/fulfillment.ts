import { noteLine, statusParts, type RenderedStatusEmail, type StatusEmailConfig, type StatusEmailData } from "./shared";

// Emails 3, 4 and 5.
export type FulfillmentStatus = "in_production" | "out_for_shipping" | "received_successfully";

export function renderFulfillmentEmail(
  status: FulfillmentStatus,
  d: StatusEmailData,
  ticketUrl: string | null,
  config: StatusEmailConfig,
): RenderedStatusEmail {
  const { trackUrl, form, when, sign, lines } = statusParts(d, ticketUrl, config);
  switch (status) {
    case "in_production":
      return {
        template: "3-in-production",
        content: {
          subject: "START: COLLECTIONS - In Production",
          text: lines([
            `Hello ${d.buyerName},`,
            "",
            "Our team started production on your START: COLLECTIONS order.",
            "",
            "Production Notice",
            `Order ID: ${d.orderId}`,
            "Order Status: In Production",
            `Tracking Page: ${trackUrl} (use your Order ID and the last 4 digits of your contact number)`,
            noteLine(d.note),
            "",
            "Your START: COLLECTIONS item represents intellect, regional pride, and belonging in the DOST technoscholar network. We will email you again when your order ships.",
            "",
            sign("START: COLLECTIONS Team"),
          ]),
        },
      };
    case "out_for_shipping":
      return {
        template: "4-out-for-shipping",
        content: {
          subject: "START: COLLECTIONS - Out for Shipping",
          text: lines([
            `Hello ${d.buyerName},`,
            "",
            "Your START: COLLECTIONS order left our facility and is on the way to your address. Soon you will use or wear a symbol of our unified technoscholar community.",
            "",
            "Shipping Notice",
            `Order ID: ${d.orderId}`,
            `Tracking Page: ${trackUrl} (use your Order ID and the last 4 digits of your contact number)`,
            `Delivery Address: ${d.universityAddress}`,
            `Home Address: ${d.homeAddress}`,
            `Landmark: ${d.homeLandmark}`,
            noteLine(d.note),
            "",
            "Please keep your phone line open for updates from the delivery rider.",
            "",
            sign("START: COLLECTIONS Team"),
          ]),
        },
      };
    case "received_successfully":
      return {
        template: "5-order-delivered",
        content: {
          subject: "Order Delivered: Thank You for Supporting START: COLLECTIONS",
          text: lines([
            `Hello ${d.buyerName},`,
            "",
            "Our finance team marked your START: COLLECTIONS order as received.",
            "",
            "Thank you for buying from START: COLLECTIONS. Your purchase supports START-DOST projects and connects you with fellow DOST technoscholars across the Philippines. Whenever you use or wear your item, peers across the country will recognize you as part of our community.",
            "",
            "Order Summary",
            `Order ID: ${d.orderId}`,
            "Order Status: Received Successfully",
            `Date Completed: ${when}`,
            noteLine(d.note),
            "",
            `If you need help with your order, submit a request through the merch ticket form within 2 days: ${form}`,
            "",
            sign("START: COLLECTIONS Team"),
          ]),
        },
      };
  }
}
