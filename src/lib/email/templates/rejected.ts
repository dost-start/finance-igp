import { footer, formatManila, type EmailContent } from "./shared";

export const REJECT_REASONS = ["Unreadable receipt", "Incorrect amount", "Invalid reference number"] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

// Finance's final rule: buyers have 48 hours after a rejection to send a new receipt. It is a setting,
// not a guess: REJECTION_DEADLINE_HOURS (a whole number of hours) changes it without a code change.
export const REJECTION_DEADLINE_HOURS = 48;

export function rejectionDeadlineHours(env: Record<string, string | undefined> = process.env): number {
  const raw = env.REJECTION_DEADLINE_HOURS?.trim();
  return raw && /^\d{1,4}$/.test(raw) && Number(raw) >= 1 ? Number(raw) : REJECTION_DEADLINE_HOURS;
}

export function rejectionDeadline(from: Date, hours = rejectionDeadlineHours()): Date {
  return new Date(from.getTime() + hours * 3_600_000);
}

// Email 9: payment rejected. No Order ID here: the order is not confirmed yet.
export function renderEmail9(d: { buyerName: string; submissionReference?: string; reason: RejectReason; deadline: Date }, ticketUrl: string | null): EmailContent {
  const form = ticketUrl ?? "(the merch ticket form link will be added soon)";
  const text = [
    `Hello ${d.buyerName},`,
    "",
    "Our finance team reviewed your order and rejected your payment submission.",
    "",
    ...(d.submissionReference ? [`Submission Reference: ${d.submissionReference}`, ""] : []),
    `Reason for Rejection: ${d.reason}`,
    "",
    "Next Steps",
    "Submit a new payment receipt through our merch ticket form to keep your order active.",
    "",
    `Merch Ticket Form Link: ${form}`,
    `Submission Deadline: ${formatManila(d.deadline)}`,
    "",
    "Instructions for Submission",
    "1. Open the merch ticket form link above.",
    "2. Enter your Submission Reference, and the full name, email address, and contact number from your order.",
    "3. Upload a readable image of your payment receipt showing the reference number, date, and amount paid.",
    "4. Submit the form before the deadline listed above.",
    "",
    "Please do not send a second payment unless our finance team asks you to.",
    "",
    "Finance will send your Order ID and tracking link after verifying your new receipt.",
    "",
    "Best regards,",
    "START: COLLECTIONS Finance Team",
    "",
    "--",
    footer(ticketUrl),
  ].join("\n");
  return { subject: "[Action Required] START: COLLECTIONS - Payment Rejected", text };
}
