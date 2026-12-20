// One ordered item as the emails show it. A sticker pack carries its picked codes in place of a size.
export type EmailItem = { name: string; size: string; quantity: number; selection?: string[] | null };

// Wording from docs/email-templates.md (v2). All emails are no-reply, and Email 1 never
// contains the Order ID: buyers get it only after finance verifies the payment.
export type EmailContent = { subject: string; text: string };

export function ticketFormUrl(env: Record<string, string | undefined> = process.env): string | null {
  const url = env.MERCH_TICKET_FORM_URL?.trim();
  return url ? url : null;
}

export function footer(ticketUrl: string | null): string {
  const help = ticketUrl
    ? `For questions, changes, or cancellations, use the merch ticket form: ${ticketUrl}`
    : "For questions, changes, or cancellations, please use the merch ticket form (link coming soon).";
  return `This is an automated message from a no-reply address. Please do not reply. ${help}`;
}

export function formatManila(date: Date): string {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Manila" }).format(date);
}

// The short form for the admin screens, where dates sit in narrow table columns: "Nov 11, 2026, 12:53 AM".
// Emails and the buyer's tracking page keep the long form above.
export function formatManilaShort(date: Date): string {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(date);
}

// ---------------------------------------------------------------------------------------------
// Shared by emails 3 to 8: one per status finance moves an order to after payment is confirmed. Wording is
// from docs/email-templates.md. Finance can add an optional note when changing a status; it is
// printed on its own line. Only a hash of the tracking token is stored, so these emails link to
// the tracking page (Order ID plus last 4 digits) and not to a personal link; the link in Email 2
// keeps working.
export const STATUS_EMAIL_STATUSES = ["in_production", "out_for_shipping", "received_successfully", "canceled", "refund_in_process", "refund_successful"] as const;
export type StatusEmailStatus = (typeof STATUS_EMAIL_STATUSES)[number];
export const isStatusEmailStatus = (s: string): s is StatusEmailStatus => (STATUS_EMAIL_STATUSES as readonly string[]).includes(s);
// The template each status email uses, so a status change can queue it before it is rendered.
export const STATUS_TEMPLATE: Record<StatusEmailStatus, string> = {
  in_production: "3-in-production",
  out_for_shipping: "4-out-for-shipping",
  received_successfully: "5-order-delivered",
  canceled: "6-canceled",
  refund_in_process: "7-refund-in-process",
  refund_successful: "8-refund-successful",
};

export type StatusEmailData = {
  buyerName: string;
  orderId: string;
  totalCentavos: number;
  universityAddress: string;
  homeAddress: string;
  homeLandmark: string;
  note?: string | null;
  at: Date; // when the status was set
  submissionReference?: string;
  items?: EmailItem[];
  // Filled in as finance records them (src/lib/order-details.ts).
  productionBatch?: string | null;
  courier?: string | null;
  trackingNumber?: string | null;
  trackingLink?: string | null;
  amountReceivedCentavos?: number | null; // 0 = canceled with no payment received
  refundCentavos?: number | null;
  refundReason?: string | null;
  payoutReference?: string | null;
  refundedAt?: Date | null;
};

export type StatusEmailConfig = { siteUrl: string; refundTimeframe: string };

// Finance's final refund timeframe, the same for every order: 5 to 7 business days. It is a setting,
// not a guess: REFUND_TIMEFRAME changes the wording without a code change.
export const DEFAULT_REFUND_TIMEFRAME = "5 to 7 business days";

export function statusEmailConfig(env: Record<string, string | undefined> = process.env): StatusEmailConfig {
  return {
    siteUrl: (env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
    refundTimeframe: env.REFUND_TIMEFRAME?.trim() || DEFAULT_REFUND_TIMEFRAME,
  };
}

// Finance-typed text goes into the email body, so keep it to one tidy paragraph.
export function cleanNote(note: string | null | undefined): string | null {
  const t = (note ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  return t === "" ? null : t;
}

export const noteLine = (note: string | null | undefined): string[] => {
  const n = cleanNote(note);
  return n ? [`Note from finance: ${n}`] : [];
};

// The pieces every status email uses.
export function statusParts(d: StatusEmailData, ticketUrl: string | null, config: StatusEmailConfig) {
  return {
    trackUrl: `${config.siteUrl}/track`,
    form: ticketUrl ?? "(the merch ticket form link will be added soon)",
    when: formatManila(d.at),
    sign: (team: string) => ["Best regards,", team, "", "--", footer(ticketUrl)],
    lines: (parts: (string | string[])[]) => parts.flat().join("\n"),
  };
}
export type RenderedStatusEmail = { template: string; content: EmailContent };
