"use server";

import { and, asc, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { requireAdmin, writeAudit } from "@/lib/admin";
import { emailBudget } from "@/lib/email/budget";
import { checkBudget } from "@/lib/email/limit";
import { EMAIL_2, EMAIL_9, deliverOutbox, queueEmail, requeueConfirmation, retryNow } from "@/lib/email/outbox";
import { REJECT_REASONS, cleanNote, rejectionDeadline, type RejectReason } from "@/lib/email/templates";
import { changeStatus, correctStatus, sendStatusEmails } from "@/lib/status-change";
import { canTransition } from "@/lib/status";
import { PAID_STATUSES } from "@/lib/shop-audit";
import { mintTrackingToken } from "@/lib/tracking";

const uuid = z.uuid();
const BULK_MAX = 100;

// After a review, jump to the oldest order still waiting, so finance can work through the queue.
async function nextPendingId(excludeId: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .innerJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id))
    .where(and(eq(schema.orders.status, "pending_payment"), ne(schema.orders.id, excludeId)))
    .orderBy(asc(schema.paymentProofs.createdAt))
    .limit(1);
  return row?.id ?? null;
}

async function goNext(done: string, orderUuid: string): Promise<never> {
  const next = await nextPendingId(orderUuid);
  redirect(next ? `/admin/orders/${next}?done=${done}` : `/admin?done=${done}`);
}

// Gmail's daily cap: when the email would not fit, the action is refused up front and nothing changes,
// so no buyer is left without the email for their new status.
async function emailRoomOrRedirect(orderUuid: string): Promise<void> {
  if (!checkBudget(await emailBudget(), 1).ok) redirect(`/admin/orders/${orderUuid}?notice=email_limit`);
}

function stale(orderUuid: string): never {
  redirect(`/admin/orders/${orderUuid}?notice=changed`);
}

async function loadOrder(orderUuid: string) {
  const db = getDb();
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderUuid)).limit(1);
  return order ?? null;
}

// Confirm: Pending Payment -> Payment Confirmed. Mints the tracking token (only its hash is
// stored), records who verified, and emails the Order ID and tracking link.
export async function confirmPayment(orderUuid: string) {
  const admin = await requireAdmin();
  if (!uuid.safeParse(orderUuid).success) redirect("/admin");
  const order = await loadOrder(orderUuid);
  if (!order) redirect("/admin");
  if (!canTransition(order.status, "payment_confirmation")) stale(orderUuid);
  await emailRoomOrRedirect(orderUuid);

  const { token, hash } = mintTrackingToken();
  const db = getDb();
  const outboxId = await db.transaction(async (tx) => {
    const moved = await tx
      .update(schema.orders)
      .set({ status: "payment_confirmation", trackingTokenHash: hash })
      .where(and(eq(schema.orders.id, orderUuid), eq(schema.orders.status, "pending_payment")))
      .returning({ id: schema.orders.id });
    if (moved.length === 0) return null;
    await tx.update(schema.paymentProofs).set({ verifiedBy: admin.id }).where(eq(schema.paymentProofs.orderUuid, orderUuid));
    await tx.insert(schema.statusEvents).values({ orderUuid, status: "payment_confirmation", changedBy: admin.id });
    await writeAudit(tx, { adminId: admin.id, action: "payment.confirm", orderUuid, before: { status: "pending_payment" }, after: { status: "payment_confirmation" } });
    return (await queueEmail(tx, { orderUuid, template: EMAIL_2 })) ?? "";
  });
  if (outboxId === null) stale(orderUuid);

  // The token is only in memory here; if this first try fails, a retry mints a new one.
  if (outboxId) after(() => deliverOutbox(outboxId, { trackingToken: token }).then(() => undefined));
  await goNext("confirmed", orderUuid);
}

// Reject: Pending Payment -> Payment Rejected, with one of the agreed reasons, and Email 9.
export async function rejectPayment(orderUuid: string, formData: FormData) {
  const admin = await requireAdmin();
  if (!uuid.safeParse(orderUuid).success) redirect("/admin");
  const reason = String(formData.get("reason") ?? "") as RejectReason;
  if (!REJECT_REASONS.includes(reason)) redirect(`/admin/orders/${orderUuid}?notice=reason`);
  const order = await loadOrder(orderUuid);
  if (!order) redirect("/admin");
  if (!canTransition(order.status, "payment_rejected")) stale(orderUuid);
  await emailRoomOrRedirect(orderUuid);

  const deadline = rejectionDeadline(new Date());
  const outboxId = await getDb().transaction(async (tx) => {
    const moved = await tx
      .update(schema.orders)
      .set({ status: "payment_rejected" })
      .where(and(eq(schema.orders.id, orderUuid), eq(schema.orders.status, "pending_payment")))
      .returning({ id: schema.orders.id });
    if (moved.length === 0) return null;
    await tx.insert(schema.statusEvents).values({ orderUuid, status: "payment_rejected", changedBy: admin.id, note: reason });
    await writeAudit(tx, { adminId: admin.id, action: "payment.reject", orderUuid, before: { status: "pending_payment" }, after: { status: "payment_rejected", reason } });
    return (await queueEmail(tx, { orderUuid, template: EMAIL_9, params: { reason, deadline: deadline.toISOString() }, repeat: true })) ?? "";
  });
  if (outboxId === null) stale(orderUuid);

  if (outboxId) after(() => deliverOutbox(outboxId).then(() => undefined));
  await goNext("rejected", orderUuid);
}

// One step forward after confirmation (production, shipping, received, cancel and the refund steps).
// Finance can add a note: it is saved in the order's history and printed in the buyer's email.
export async function setOrderStatus(orderUuid: string, to: OrderStatus, formData: FormData) {
  const admin = await requireAdmin();
  if (!uuid.safeParse(orderUuid).success) redirect("/admin");
  const note = String(formData.get("note") ?? "");
  if (to === "canceled" && !cleanNote(note)) redirect(`/admin/orders/${orderUuid}?notice=cancel_reason`);
  await emailRoomOrRedirect(orderUuid);

  const result = await changeStatus(admin, orderUuid, to, note);
  if (!result.ok) {
    if (result.reason === "missing") redirect("/admin");
    if (result.reason === "details") redirect(`/admin/orders/${orderUuid}?notice=details`);
    stale(orderUuid);
  }
  after(() => sendStatusEmails([result.order]));
  redirect(`/admin/orders/${orderUuid}?done=status`);
}

// Fix a wrong status. Needs a reason, is recorded, and sends no email.
export async function correctOrderStatus(orderUuid: string, formData: FormData) {
  const admin = await requireAdmin();
  if (!uuid.safeParse(orderUuid).success) redirect("/admin");
  const to = String(formData.get("to") ?? "") as OrderStatus;
  const result = await correctStatus(admin, orderUuid, to, String(formData.get("reason") ?? ""));
  if (!result.ok) {
    if (result.reason === "missing") redirect("/admin");
    if (result.reason === "no_reason") redirect(`/admin/orders/${orderUuid}?notice=correction_reason`);
    stale(orderUuid);
  }
  redirect(`/admin/orders/${orderUuid}?done=corrected`);
}

// Resend confirmation: for a buyer whose Email 2 never arrived (or who lost it). Only the tracking
// token's hash is stored, so the old link cannot be sent again: this mints a new one, which also
// retires the old link. Recorded in the audit log.
export async function resendConfirmation(orderUuid: string) {
  const admin = await requireAdmin();
  if (!uuid.safeParse(orderUuid).success) redirect("/admin");
  const order = await loadOrder(orderUuid);
  if (!order) redirect("/admin");
  if (!order.trackingTokenHash || !(PAID_STATUSES as readonly string[]).includes(order.status)) redirect(`/admin/orders/${orderUuid}?notice=resend_not_allowed`);
  await emailRoomOrRedirect(orderUuid);

  const outboxId = await getDb().transaction(async (tx) => {
    await writeAudit(tx, { adminId: admin.id, action: "email.resend_confirmation", orderUuid, before: null, after: { template: EMAIL_2 } });
    return requeueConfirmation(tx, orderUuid);
  });
  after(() => deliverOutbox(outboxId).then(() => undefined));
  redirect(`/admin/orders/${orderUuid}?done=resent`);
}

// "Try again now" on the email log: sends every email that is still waiting or gave up, without
// repeating any status change.
export async function retryEmails(formData: FormData) {
  await requireAdmin();
  const ids = [...new Set(formData.getAll("ids").map(String))].filter((id) => uuid.safeParse(id).success).slice(0, BULK_MAX);
  if (ids.length === 0) redirect("/admin/emails");
  if (!checkBudget(await emailBudget(), ids.length).ok) redirect("/admin/emails?notice=email_limit");
  const counts = await retryNow(ids);
  revalidatePath("/admin/emails");
  redirect(`/admin/emails?retried=${counts.sent}&left=${ids.length - counts.sent}`);
}
