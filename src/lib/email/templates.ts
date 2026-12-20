import { renderFulfillmentEmail } from "./templates/fulfillment";
import { renderMoneyEmail } from "./templates/money";
import { statusEmailConfig, type RenderedStatusEmail, type StatusEmailConfig, type StatusEmailData, type StatusEmailStatus } from "./templates/shared";

// The nine buyer emails, one file per kind in ./templates. Import them from here.
export * from "./templates/shared";
export * from "./templates/received";
export * from "./templates/confirmed";
export * from "./templates/rejected";

export function renderStatusEmail(status: StatusEmailStatus, d: StatusEmailData, ticketUrl: string | null, config: StatusEmailConfig = statusEmailConfig()): RenderedStatusEmail {
  switch (status) {
    case "in_production":
    case "out_for_shipping":
    case "received_successfully":
      return renderFulfillmentEmail(status, d, ticketUrl, config);
    default:
      return renderMoneyEmail(status, d, ticketUrl, config);
  }
}
