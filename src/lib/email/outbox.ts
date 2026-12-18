import "server-only";
import { and, eq, inArray, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { OutboxParams } from "@/db/schema";
import { formatAddress } from "@/lib/address";
import { mintTrackingToken, trackingUrl } from "@/lib/tracking";
import { afterTry, claimUntil } from "./outbox-policy";
import { sendOrderEmail } from "./send";
import {
  REJECT_REASONS,
  isStatusEmailStatus,
  renderEmail1,
  renderEmail2,
  renderEmail9,
  renderStatusEmail,
  ticketFormUrl,
  type EmailContent,
  type RejectReason,
} from "./templates";

// The email outbox: queue an email with the change that causes it, then send it. A row that does not
// go out is tried again later (see outbox-policy.ts) by the cron and the email log's retry button.

type Tx = Pick<ReturnType<typeof getDb>, "insert">;

export const EMAIL_1 = "1-order-received";
export const EMAIL_2 = "2-payment-confirmation";
export const EMAIL_9 = "9-payment-rejected";

// Queues one email inside the caller's transaction. Returns the row id, or null when this template was
// already queued for the order (each template goes to a buyer once, see the unique index).
export async function queueEmail(tx: Tx, input: { orderUuid: string; template: string; params?: OutboxParams }): Promise<string | null> {
  const [row] = await tx
    .insert(schema.emailOutbox)
    .values({ orderUuid: input.orderUuid, template: input.template, params: input.params ?? {} })
    .onConflictDoNothing()
    .returning({ id: schema.emailOutbox.id });
  return row?.id ?? null;
}

// Queues Email 2 again for an order whose confirmation never arrived (or was lost). The row is reset
// to a fresh start, and marked so that sending it mints a new tracking link even though Email 2 was
// already sent once.
export async function requeueConfirmation(tx: Tx, orderUuid: string): Promise<string> {
  const [row] = await tx
    .insert(schema.emailOutbox)
    .values({ orderUuid, template: EMAIL_2, params: { force: true } })
    .onConflictDoUpdate({
      target: [schema.emailOutbox.orderUuid, schema.emailOutbox.template],
      set: { params: { force: true }, state: "pending", attempts: 0, lastResult: null, nextAttemptAt: new Date(), sentAt: null },
    })
    .returning({ id: schema.emailOutbox.id });
  return row.id;
}

async function itemsFor(orderUuid: string) {
  return getDb()
    .select({ name: schema.products.name, size: schema.orderItems.size, quantity: schema.orderItems.quantity, selection: schema.orderItems.selection })
    .from(schema.orderItems)
    .innerJoin(schema.products, eq(schema.products.id, schema.orderItems.productId))
    .where(eq(schema.orderItems.orderUuid, orderUuid));
}

type Order = typeof schema.orders.$inferSelect;

// Builds the email from the order as it is now plus the queued params. Email 2 needs the tracking
// link: the caller passes the token it just minted, and a retry mints a new one (only its hash is
// stored, so an old token cannot be recovered), which also retires any link from an earlier attempt.
async function render(template: string, order: Order, params: OutboxParams, token: string | undefined): Promise<EmailContent | null> {
  const ticket = ticketFormUrl();
  if (template === EMAIL_1) {
    return renderEmail1(
      { buyerName: order.buyerName, items: await itemsFor(order.id), totalCentavos: order.totalCentavos, universityAddress: order.universityAddress, homeAddress: formatAddress(order), homeLandmark: order.homeLandmark },
      ticket,
    );
  }
  if (template === EMAIL_2) {
    if (!order.trackingTokenHash) return null; // never confirmed: there is no tracking page to link to
    let t = token;
    if (!t) {
      const minted = mintTrackingToken();
      await getDb().update(schema.orders).set({ trackingTokenHash: minted.hash }).where(eq(schema.orders.id, order.id));
      t = minted.token;
    }
    return renderEmail2(
      { buyerName: order.buyerName, orderId: order.orderId, trackingUrl: trackingUrl(t), contactLast4: order.contactLast4, items: await itemsFor(order.id), totalCentavos: order.totalCentavos },
      ticket,
    );
  }
  if (template === EMAIL_9) {
    const reason = (REJECT_REASONS as readonly string[]).includes(params.reason ?? "") ? (params.reason as RejectReason) : null;
    if (!reason || !params.deadline) return null;
    return renderEmail9({ buyerName: order.buyerName, reason, deadline: new Date(params.deadline) }, ticket);
  }
  if (params.status && isStatusEmailStatus(params.status)) {
    return renderStatusEmail(
      params.status,
      {
        buyerName: order.buyerName,
        orderId: order.orderId,
        totalCentavos: order.totalCentavos,
        universityAddress: order.universityAddress,
        homeAddress: formatAddress(order),
        homeLandmark: order.homeLandmark,
        note: params.note ?? null,
        at: params.at ? new Date(params.at) : new Date(),
      },
      ticket,
    ).content;
  }
  return null;
}

async function alreadySent(orderUuid: string, template: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: schema.emailLogs.id })
    .from(schema.emailLogs)
    .where(and(eq(schema.emailLogs.orderUuid, orderUuid), eq(schema.emailLogs.template, template), eq(schema.emailLogs.result, "sent")))
    .limit(1);
  return Boolean(row);
}

export type DeliverResult = "sent" | "retry" | "gave_up" | "busy" | "missing";

// Tries one queued email. Safe to call from several places at once: a row is claimed before it is
// sent, and a row that is not due (or already sent) is left alone.
export async function deliverOutbox(id: string, opts: { trackingToken?: string } = {}): Promise<DeliverResult> {
  const db = getDb();
  const now = new Date();
  const [row] = await db
    .update(schema.emailOutbox)
    .set({ nextAttemptAt: claimUntil(now) })
    .where(and(eq(schema.emailOutbox.id, id), eq(schema.emailOutbox.state, "pending"), lte(schema.emailOutbox.nextAttemptAt, now)))
    .returning();
  if (!row) return "busy";

  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, row.orderUuid)).limit(1);
  if (!order) return "missing";

  // An email that went out before the outbox existed (or by another route) is not sent again,
  // unless finance asked for it on purpose (Resend confirmation).
  if (!row.params.force && (await alreadySent(order.id, row.template))) {
    await db.update(schema.emailOutbox).set({ state: "sent", lastResult: "skipped: already sent", nextAttemptAt: now }).where(eq(schema.emailOutbox.id, id));
    return "sent";
  }

  let result: string;
  try {
    const content = await render(row.template, order, row.params, opts.trackingToken);
    result = content ? await sendOrderEmail({ orderUuid: order.id, template: row.template, to: order.email, content }) : "failed: nothing to send";
  } catch {
    result = "failed: could not build the email";
  }
  // "nothing to send" can never succeed later, so it gives up at once.
  const next = result === "failed: nothing to send" ? { state: "gave_up" as const, attempts: row.attempts + 1, nextAttemptAt: now } : afterTry(result, row.attempts, now);
  await db
    .update(schema.emailOutbox)
    .set({ state: next.state, attempts: next.attempts, nextAttemptAt: next.nextAttemptAt, lastResult: result, sentAt: next.state === "sent" ? now : null })
    .where(eq(schema.emailOutbox.id, id));
  return next.state === "sent" ? "sent" : next.state === "gave_up" ? "gave_up" : "retry";
}

const CONCURRENCY = 4;

// Sends several queued emails a few at a time, so a bulk update of a hundred orders neither hammers
// Gmail nor runs for minutes. One failure never stops the rest.
export async function deliverMany(ids: string[]): Promise<Record<DeliverResult, number>> {
  const counts: Record<DeliverResult, number> = { sent: 0, retry: 0, gave_up: 0, busy: 0, missing: 0 };
  const queue = [...ids];
  async function worker() {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        counts[await deliverOutbox(id)] += 1;
      } catch {
        counts.retry += 1;
        console.error("outbox delivery failed");
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
  return counts;
}

// The cron's job: every email that is due for another try, oldest first.
export async function deliverDue(limit = 100): Promise<Record<DeliverResult, number>> {
  const due = await getDb()
    .select({ id: schema.emailOutbox.id })
    .from(schema.emailOutbox)
    .where(and(eq(schema.emailOutbox.state, "pending"), lte(schema.emailOutbox.nextAttemptAt, new Date())))
    .orderBy(schema.emailOutbox.nextAttemptAt)
    .limit(limit);
  return deliverMany(due.map((d) => d.id));
}

// Finance's "Try again" on the email log: makes the chosen emails due now, including ones that gave up.
export async function retryNow(ids: string[]): Promise<Record<DeliverResult, number>> {
  if (ids.length === 0) return deliverMany([]);
  await getDb()
    .update(schema.emailOutbox)
    .set({ state: "pending", attempts: 0, nextAttemptAt: new Date() })
    .where(and(inArray(schema.emailOutbox.id, ids), inArray(schema.emailOutbox.state, ["pending", "gave_up"])));
  return deliverMany(ids);
}
