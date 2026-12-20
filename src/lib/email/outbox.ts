import "server-only";
import { and, eq, inArray, lte, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { OutboxParams } from "@/db/schema";
import { formatAddress } from "@/lib/address";
import { mintTrackingToken, trackingUrl } from "@/lib/tracking";
import { CLAIM_MINUTES, SENDING, afterTry } from "./outbox-policy";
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

const t = schema.emailOutbox;

// Times are compared with the database's clock (now()), never the app server's: a row's first
// next_attempt_at comes from the database default, so a server clock that runs a little behind
// would otherwise find a brand new row "not due yet" and leave it to the daily cron.
const DB_NOW = sql`now()`;
// A row that a sender has claimed and is still sending keeps its claim; any other row becomes due now.
const DUE_UNLESS_CLAIMED = sql`case when ${t.lastResult} = ${SENDING} and ${t.nextAttemptAt} > now() then ${t.nextAttemptAt} else now() end`;
const fresh = (params: OutboxParams) => ({ params, state: "pending", attempts: 0, lastResult: null, nextAttemptAt: DUE_UNLESS_CLAIMED, sentAt: null });

// Queues one email inside the caller's transaction and returns the row id.
// Email 1 and Email 2 go to a buyer once (the unique index): queueing again returns null and changes nothing.
// A repeatable email (a second rejection, or a status the order reaches again after a correction) resets
// the existing row with the new details and marks it to be sent even though this template went out before.
export async function queueEmail(tx: Tx, input: { orderUuid: string; template: string; params?: OutboxParams; repeat?: boolean }): Promise<string | null> {
  const params = input.params ?? {};
  const insert = tx.insert(t).values({ orderUuid: input.orderUuid, template: input.template, params });
  const [row] = await (input.repeat
    ? insert.onConflictDoUpdate({ target: [t.orderUuid, t.template], set: fresh({ ...params, force: true }) })
    : insert.onConflictDoNothing()
  ).returning({ id: t.id });
  return row?.id ?? null;
}

// Queues Email 2 again for an order whose confirmation never arrived (or was lost). The row is reset
// to a fresh start, and marked so that sending it mints a new tracking link even though Email 2 was
// already sent once. A send that is under way right now is left to finish.
export async function requeueConfirmation(tx: Tx, orderUuid: string): Promise<string> {
  const [row] = await tx
    .insert(t)
    .values({ orderUuid, template: EMAIL_2, params: { force: true } })
    .onConflictDoUpdate({ target: [t.orderUuid, t.template], set: fresh({ force: true }) })
    .returning({ id: t.id });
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

type Rendered = { content: EmailContent; newTokenHash?: string };

// Builds the email from the order as it is now plus the queued params. Email 2 needs the tracking
// link: the caller passes the token it just minted, and a retry mints a new one (only its hash is
// stored, so an old token cannot be recovered). The new hash is saved only once that email has gone
// out, so a retry that fails never retires the link the buyer may already have.
async function render(template: string, order: Order, params: OutboxParams, token: string | undefined): Promise<Rendered | null> {
  const ticket = ticketFormUrl();
  if (template === EMAIL_1) {
    return {
      content: renderEmail1(
        { submissionReference: order.submissionReference, buyerName: order.buyerName, items: await itemsFor(order.id), totalCentavos: order.totalCentavos, universityAddress: order.universityAddress, homeAddress: formatAddress(order), homeLandmark: order.homeLandmark },
        ticket,
      ),
    };
  }
  if (template === EMAIL_2) {
    if (!order.trackingTokenHash) return null; // never confirmed: there is no tracking page to link to
    const minted = token ? null : mintTrackingToken();
    const content = renderEmail2(
      { buyerName: order.buyerName, orderId: order.orderId, trackingUrl: trackingUrl(token ?? minted!.token), contactLast4: order.contactLast4, items: await itemsFor(order.id), totalCentavos: order.totalCentavos },
      ticket,
    );
    return { content, newTokenHash: minted?.hash };
  }
  if (template === EMAIL_9) {
    const reason = (REJECT_REASONS as readonly string[]).includes(params.reason ?? "") ? (params.reason as RejectReason) : null;
    if (!reason || !params.deadline) return null;
    return { content: renderEmail9({ buyerName: order.buyerName, submissionReference: order.submissionReference, reason, deadline: new Date(params.deadline) }, ticket) };
  }
  if (params.status && isStatusEmailStatus(params.status)) {
    const content = renderStatusEmail(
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
        submissionReference: order.submissionReference,
        // The Order ID is first given in Email 2, with the tracking link. Before that the buyer only knows the reference.
        orderIdKnown: Boolean(order.trackingTokenHash),
        items: await itemsFor(order.id),
        productionBatch: order.productionBatch,
        courier: order.courier,
        trackingNumber: order.trackingNumber,
        trackingLink: order.trackingLink,
        amountReceivedCentavos: order.amountReceivedCentavos,
        refundCentavos: order.refundCentavos,
        refundReason: order.refundReason,
        payoutReference: order.payoutReference,
        refundedAt: order.refundedAt,
      },
      ticket,
    ).content;
    return { content };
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
  const [row] = await db
    .update(t)
    .set({ nextAttemptAt: sql`now() + ${sql.raw(`interval '${CLAIM_MINUTES} minutes'`)}`, lastResult: SENDING })
    .where(and(eq(t.id, id), eq(t.state, "pending"), lte(t.nextAttemptAt, DB_NOW)))
    .returning();
  if (!row) return "busy";
  const now = new Date();

  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, row.orderUuid)).limit(1);
  if (!order) return "missing";

  // An email that went out before the outbox existed (or by another route) is not sent again,
  // unless it was asked for on purpose (Resend confirmation, or a repeat such as a second rejection).
  if (!row.params.force && (await alreadySent(order.id, row.template))) {
    await db.update(t).set({ state: "sent", lastResult: "skipped: already sent", nextAttemptAt: now }).where(eq(t.id, id));
    return "sent";
  }

  let result: string;
  try {
    const rendered = await render(row.template, order, row.params, opts.trackingToken);
    result = rendered ? await sendOrderEmail({ orderUuid: order.id, template: row.template, to: order.email, content: rendered.content }) : "failed: nothing to send";
    if (result === "sent" && rendered?.newTokenHash) {
      await db.update(schema.orders).set({ trackingTokenHash: rendered.newTokenHash }).where(eq(schema.orders.id, order.id));
    }
  } catch {
    result = "failed: could not build the email";
  }
  // "nothing to send" can never succeed later, so it gives up at once.
  const next = result === "failed: nothing to send" ? { state: "gave_up" as const, attempts: row.attempts + 1, nextAttemptAt: now } : afterTry(result, row.attempts, now);
  await db
    .update(t)
    .set({ state: next.state, attempts: next.attempts, nextAttemptAt: next.nextAttemptAt, lastResult: result, sentAt: next.state === "sent" ? now : null })
    .where(eq(t.id, id));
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
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.state, "pending"), lte(t.nextAttemptAt, DB_NOW)))
    .orderBy(t.nextAttemptAt)
    .limit(limit);
  return deliverMany(due.map((d) => d.id));
}

// Finance's "Try again" on the email log: makes the chosen emails due now, including ones that gave up.
// An email that is being sent at this moment is left alone, so it never goes out twice.
export async function retryNow(ids: string[]): Promise<Record<DeliverResult, number>> {
  if (ids.length === 0) return deliverMany([]);
  const notSendingNow = or(sql`${t.lastResult} is distinct from ${SENDING}`, lte(t.nextAttemptAt, DB_NOW));
  await getDb()
    .update(t)
    .set({ state: "pending", attempts: 0, nextAttemptAt: DB_NOW })
    .where(and(inArray(t.id, ids), inArray(t.state, ["pending", "gave_up"]), notSendingNow));
  return deliverMany(ids);
}
