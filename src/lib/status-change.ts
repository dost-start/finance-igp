import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { writeAudit } from "@/lib/admin";
import type { Admin } from "@/lib/admin-accounts";
import { deliverMany, queueEmail } from "@/lib/email/outbox";
import { STATUS_TEMPLATE, cleanNote, isStatusEmailStatus } from "@/lib/email/templates";
import { detailsProblem, type OrderDetails } from "@/lib/order-details";
import { canCorrect, generalNextStatuses, nothingToRefund } from "@/lib/status";
import { formatAddress } from "@/lib/address";

// One status change after payment confirmation (production, shipping, received, cancel, refund).
// Used for a single order and for each order in a bulk update, so both follow the same rules:
// forward steps only, checked against the order's current status in the same statement that saves it.
export type ChangedOrder = {
  uuid: string;
  orderId: string;
  buyerName: string;
  email: string;
  totalCentavos: number;
  universityAddress: string;
  homeAddress: string;
  homeLandmark: string;
  to: OrderStatus;
  note: string | null;
  at: Date;
  outboxId: string | null; // the status email queued with this change, if the status has one
};

export type ChangeResult =
  | { ok: true; order: ChangedOrder }
  | { ok: false; reason: "missing" }
  | { ok: false; reason: "details"; orderId: string; message: string } // something finance must fill in first
  | { ok: false; reason: "not_allowed"; orderId: string; from: OrderStatus };

export async function changeStatus(admin: Admin, orderUuid: string, to: OrderStatus, rawNote: string | null, details: OrderDetails = {}): Promise<ChangeResult> {
  const db = getDb();
  const note = cleanNote(rawNote);
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderUuid)).limit(1);
  if (!order) return { ok: false, reason: "missing" };
  if (!generalNextStatuses(order.status, order.amountReceivedCentavos).includes(to)) return { ok: false, reason: "not_allowed", orderId: order.orderId, from: order.status };
  const problem = detailsProblem(to, { ...order, ...details }, note);
  if (problem) return { ok: false, reason: "details", orderId: order.orderId, message: problem };

  const at = new Date();
  // The buyer's email is queued in the same transaction, so the status and its email are saved together.
  const moved = await db.transaction(async (tx) => {
    const updated = await tx
      .update(schema.orders)
      .set({ ...details, status: to })
      .where(and(eq(schema.orders.id, orderUuid), eq(schema.orders.status, order.status)))
      .returning({ id: schema.orders.id });
    if (updated.length === 0) return null;
    await tx.insert(schema.statusEvents).values({ orderUuid, status: to, changedBy: admin.id, note });
    await writeAudit(tx, { adminId: admin.id, action: "status.change", orderUuid, before: { status: order.status }, after: { status: to, note, ...details } });
    const outboxId = isStatusEmailStatus(to) ? await queueEmail(tx, { orderUuid, template: STATUS_TEMPLATE[to], params: { status: to, note, at: at.toISOString() }, repeat: true }) : null;
    return { outboxId };
  });
  // Someone else changed it between the read and the write: report the current state, change nothing.
  if (!moved) return { ok: false, reason: "not_allowed", orderId: order.orderId, from: order.status };

  return {
    ok: true,
    order: {
      uuid: order.id,
      orderId: order.orderId,
      buyerName: order.buyerName,
      email: order.email,
      totalCentavos: order.totalCentavos,
      universityAddress: order.universityAddress,
      homeAddress: formatAddress(order),
      homeLandmark: order.homeLandmark,
      to,
      note,
      at,
      outboxId: moved.outboxId,
    },
  };
}

// Sends the queued status email for each changed order. Anything that does not go out stays in the
// outbox and is tried again later.
export async function sendStatusEmails(changed: ChangedOrder[]): Promise<void> {
  await deliverMany(changed.flatMap((c) => (c.outboxId ? [c.outboxId] : [])));
}

// Money that turned up after an order was canceled as "no money received". The status stays Canceled, but with an
// amount recorded the refund steps open. No email here: the buyer hears when the refund starts (Email 7).
export async function recordMoneyFound(admin: Admin, orderUuid: string, amountCentavos: number): Promise<boolean> {
  const [order] = await getDb().select({ status: schema.orders.status, amount: schema.orders.amountReceivedCentavos }).from(schema.orders).where(eq(schema.orders.id, orderUuid)).limit(1);
  if (!order || !nothingToRefund(order.status, order.amount) || amountCentavos <= 0) return false;
  return getDb().transaction(async (tx) => {
    // Guarded by the recorded 0, so two admins cannot both record an amount.
    const updated = await tx
      .update(schema.orders)
      .set({ amountReceivedCentavos: amountCentavos })
      .where(and(eq(schema.orders.id, orderUuid), eq(schema.orders.status, "canceled"), eq(schema.orders.amountReceivedCentavos, 0)))
      .returning({ id: schema.orders.id });
    if (updated.length === 0) return false;
    await writeAudit(tx, { adminId: admin.id, action: "payment.found", orderUuid, before: { amountReceivedCentavos: 0 }, after: { amountReceivedCentavos: amountCentavos } });
    return true;
  });
}

export type CorrectionResult = { ok: true } | { ok: false; reason: "missing" | "not_allowed" | "no_reason" };

// Fixes a wrong status. It is recorded in the order's history and the audit log with the reason, and
// does not email the buyer (nothing new happened to their order, a mistake was undone).
export async function correctStatus(admin: Admin, orderUuid: string, to: OrderStatus, rawReason: string | null): Promise<CorrectionResult> {
  const reason = cleanNote(rawReason);
  if (!reason) return { ok: false, reason: "no_reason" };
  const db = getDb();
  const [order] = await db.select({ id: schema.orders.id, status: schema.orders.status, amountReceivedCentavos: schema.orders.amountReceivedCentavos }).from(schema.orders).where(eq(schema.orders.id, orderUuid)).limit(1);
  if (!order) return { ok: false, reason: "missing" };
  if (!canCorrect(order.status, to, order.amountReceivedCentavos)) return { ok: false, reason: "not_allowed" };

  const moved = await db.transaction(async (tx) => {
    const updated = await tx
      .update(schema.orders)
      .set({ status: to })
      .where(and(eq(schema.orders.id, orderUuid), eq(schema.orders.status, order.status)))
      .returning({ id: schema.orders.id });
    if (updated.length === 0) return false;
    await tx.insert(schema.statusEvents).values({ orderUuid, status: to, changedBy: admin.id, note: `Correction: ${reason}` });
    await writeAudit(tx, { adminId: admin.id, action: "status.correction", orderUuid, before: { status: order.status }, after: { status: to, reason } });
    return true;
  });
  return moved ? { ok: true } : { ok: false, reason: "not_allowed" };
}
