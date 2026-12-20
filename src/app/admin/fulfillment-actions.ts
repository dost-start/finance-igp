"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { requireAdmin, writeAudit } from "@/lib/admin";
import { emailBudget } from "@/lib/email/budget";
import { checkBudget } from "@/lib/email/limit";
import { changeStatus, sendStatusEmails, type ChangedOrder } from "@/lib/status-change";
import { BULK_SET_BATCH, RECORD_STATUSES, SHIPPED_STATUSES as SHIPPED, parseBatch, parseBulkTracking, parseCourier, parseDeliveryDate, parseRecordsEdit, parseStepForm } from "@/lib/fulfillment-input";
import type { OrderDetails } from "@/lib/order-details";
import { FULFILLMENT_STEPS, STATUS_LABEL } from "@/lib/status";

// Production, shipping and delivery, for one order or many. Canceling and refunds are in actions.ts.
const uuid = z.uuid();

export type StepState = { ok: boolean; message: string } | null;


// One fulfillment step for one order (production, shipping, delivery). A problem comes back as a message beside
// the form, so nothing typed is lost; success goes back to the order page.
export async function moveFulfillmentStep(orderUuid: string, to: OrderStatus, _prev: StepState, formData: FormData): Promise<StepState> {
  const admin = await requireAdmin();
  if (!uuid.safeParse(orderUuid).success) redirect("/admin");
  if (!(FULFILLMENT_STEPS as readonly string[]).includes(to)) return { ok: false, message: "That step is not available here." };
  const input = parseStepForm(to, formData);
  if (!input.ok) return { ok: false, message: input.message };
  const room = checkBudget(await emailBudget(), 1);
  if (!room.ok) return { ok: false, message: room.message };

  const result = await changeStatus(admin, orderUuid, to, input.value.note, input.value.details);
  if (!result.ok) {
    if (result.reason === "missing") redirect("/admin");
    if (result.reason === "details") return { ok: false, message: result.message };
    redirect(`/admin/orders/${orderUuid}?notice=changed`);
  }
  after(() => sendStatusEmails([result.order]));
  redirect(`/admin/orders/${orderUuid}?done=status`);
}

// Fix a typo in the batch, courier, tracking number or link after the fact. Audit logged with before and after; no
// email and no status change.
export async function editFulfillmentRecords(orderUuid: string, _prev: StepState, formData: FormData): Promise<StepState> {
  const admin = await requireAdmin();
  if (!uuid.safeParse(orderUuid).success) redirect("/admin");
  const db = getDb();
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderUuid)).limit(1);
  if (!order) redirect("/admin");
  if (!RECORD_STATUSES.includes(order.status)) return { ok: false, message: "These details can only be fixed for an order in production or later." };
  const edit = parseRecordsEdit(SHIPPED.includes(order.status), formData);
  if (!edit.ok) return { ok: false, message: edit.message };

  const before = { productionBatch: order.productionBatch, courier: order.courier, trackingNumber: order.trackingNumber, trackingLink: order.trackingLink };
  const after_ = SHIPPED.includes(order.status) ? { ...before, ...edit.value } : { ...before, productionBatch: edit.value.productionBatch };
  if (JSON.stringify(before) === JSON.stringify(after_)) return { ok: true, message: "Nothing changed." };

  const saved = await db.transaction(async (tx) => {
    const updated = await tx
      .update(schema.orders)
      .set(after_)
      .where(and(eq(schema.orders.id, orderUuid), eq(schema.orders.status, order.status)))
      .returning({ id: schema.orders.id });
    if (updated.length === 0) return false;
    await writeAudit(tx, { adminId: admin.id, action: "fulfillment.edit", orderUuid, before, after: after_ });
    return true;
  });
  if (!saved) return { ok: false, message: "Someone else changed this order first. Reload the page and try again." };
  revalidatePath(`/admin/orders/${orderUuid}`);
  return { ok: true, message: "Saved. The buyer was not emailed." };
}

export type BulkState = { ok: boolean; message: string; skipped?: string[] } | null;

const BULK_MAX = 100;
const BULK_TARGETS: readonly string[] = FULFILLMENT_STEPS; // canceling and refunds need answers per order

// Set the batch on selected In Production orders. No status change and no email; each one is audit logged.
async function bulkSetBatch(adminId: string, ids: string[], batch: string | null): Promise<BulkState> {
  if (!batch) return { ok: false, message: "Type the production batch to set." };
  const db = getDb();
  const rows = await db.select({ id: schema.orders.id, orderId: schema.orders.orderId, status: schema.orders.status, productionBatch: schema.orders.productionBatch }).from(schema.orders).where(inArray(schema.orders.id, ids));
  const skipped: string[] = [];
  let done = 0;
  for (const id of ids) {
    const row = rows.find((r) => r.id === id);
    if (!row) {
      skipped.push("An order in the selection no longer exists");
      continue;
    }
    if (row.status !== "in_production") {
      skipped.push(`${row.orderId} is ${STATUS_LABEL[row.status]}. A batch can only be set on orders In Production`);
      continue;
    }
    try {
      const ok = await db.transaction(async (tx) => {
        const u = await tx.update(schema.orders).set({ productionBatch: batch }).where(and(eq(schema.orders.id, id), eq(schema.orders.status, "in_production"))).returning({ id: schema.orders.id });
        if (u.length === 0) return false;
        await writeAudit(tx, { adminId, action: "fulfillment.batch", orderUuid: id, before: { productionBatch: row.productionBatch }, after: { productionBatch: batch } });
        return true;
      });
      if (ok) done++;
      else skipped.push(`${row.orderId} changed while you were working. Try it again`);
    } catch {
      console.error("bulk batch change failed for one order");
      skipped.push(`${row.orderId} could not be changed because of an error`);
    }
  }
  revalidatePath("/admin");
  const head = done > 0 ? `Batch "${batch}" set on ${done} ${done === 1 ? "order" : "orders"}. Buyers are not emailed.` : "No orders were changed.";
  return { ok: done > 0, message: skipped.length > 0 ? `${head} ${skipped.length} skipped.` : head, skipped };
}

// Move many selected orders to the same next status. Each order is checked on its own: one that
// cannot make that move (wrong current status) is skipped and listed, the rest go through. Every
// buyer gets the email for the new status, with the same optional note.
export async function bulkSetStatus(_prev: BulkState, formData: FormData): Promise<BulkState> {
  const admin = await requireAdmin();
  const ids = [...new Set(formData.getAll("ids").map(String))];
  const to = String(formData.get("to") ?? "");
  const note = String(formData.get("note") ?? "");

  if (ids.length === 0) return { ok: false, message: "Select at least one order first." };
  if (ids.length > BULK_MAX) return { ok: false, message: `Select at most ${BULK_MAX} orders at a time.` };
  if (!ids.every((id) => uuid.safeParse(id).success)) return { ok: false, message: "Something was wrong with the selection. Reload the page and try again." };
  if (to === BULK_SET_BATCH) return bulkSetBatch(admin.id, ids, parseBatch(formData.get("productionBatch")));
  if (!BULK_TARGETS.includes(to)) return { ok: false, message: "Choose the status to move the orders to." };

  // What is the same for every order is checked once, so a typo is caught before anything moves.
  let shared: OrderDetails = {};
  let tracking: Map<string, string> | null = null;
  if (to === "in_production") {
    const batch = parseBatch(formData.get("productionBatch"));
    if (batch) shared = { productionBatch: batch };
  } else if (to === "out_for_shipping") {
    const courier = parseCourier(formData.get("courier"));
    if (!courier.ok) return { ok: false, message: courier.message };
    shared = { courier: courier.value };
    tracking = parseBulkTracking(formData, ids);
  } else {
    const deliveryNote = String(formData.get("deliveryNote") ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
    if (!deliveryNote) return { ok: false, message: "Add a note on how delivery was confirmed." };
    const date = parseDeliveryDate(formData.get("deliveredAt"));
    if (!date.ok) return { ok: false, message: date.message };
    shared = { deliveryNote, deliveredAt: date.value };
  }
  const room = checkBudget(await emailBudget(), ids.length);
  if (!room.ok) return { ok: false, message: room.message };

  const changed: ChangedOrder[] = [];
  const skipped: string[] = [];
  for (const id of ids) {
    // One order failing (a lost connection, a bad row) must not stop the rest or hide what already moved.
    let r: Awaited<ReturnType<typeof changeStatus>>;
    try {
      // An order with no tracking number goes in with an empty one: changeStatus refuses it and it is listed.
      r = await changeStatus(admin, id, to as OrderStatus, note, tracking ? { ...shared, trackingNumber: tracking.get(id) ?? "" } : shared);
    } catch {
      console.error("bulk status change failed for one order");
      skipped.push("An order could not be changed because of an error. Try it again on its own page");
      continue;
    }
    if (r.ok) changed.push(r.order);
    else if (r.reason === "details") skipped.push(`${r.orderId}: ${r.message}`);
    else if (r.reason === "not_allowed") skipped.push(`${r.orderId} is ${STATUS_LABEL[r.from]}, which cannot move to ${STATUS_LABEL[to as OrderStatus]}`);
    else skipped.push("An order in the selection no longer exists");
  }
  if (changed.length > 0) after(() => sendStatusEmails(changed));
  revalidatePath("/admin");

  const label = STATUS_LABEL[to as OrderStatus];
  const head = changed.length > 0 ? `${changed.length} ${changed.length === 1 ? "order" : "orders"} moved to ${label}. Buyers are being emailed.` : "No orders were changed.";
  return { ok: changed.length > 0, message: skipped.length > 0 ? `${head} ${skipped.length} skipped.` : head, skipped };
}
