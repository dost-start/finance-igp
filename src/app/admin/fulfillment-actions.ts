"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { OrderStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { emailBudget } from "@/lib/email/budget";
import { checkBudget } from "@/lib/email/limit";
import { changeStatus, sendStatusEmails, type ChangedOrder } from "@/lib/status-change";
import { FULFILLMENT_STEPS, STATUS_LABEL } from "@/lib/status";

// Production, shipping and delivery, for one order or many. Canceling and refunds are in actions.ts.
const uuid = z.uuid();

export type BulkState = { ok: boolean; message: string; skipped?: string[] } | null;

const BULK_MAX = 100;
const BULK_TARGETS: readonly string[] = FULFILLMENT_STEPS; // canceling and refunds need answers per order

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
  if (!BULK_TARGETS.includes(to)) return { ok: false, message: "Choose the status to move the orders to." };
  const room = checkBudget(await emailBudget(), ids.length);
  if (!room.ok) return { ok: false, message: room.message };

  const changed: ChangedOrder[] = [];
  const skipped: string[] = [];
  for (const id of ids) {
    // One order failing (a lost connection, a bad row) must not stop the rest or hide what already moved.
    let r: Awaited<ReturnType<typeof changeStatus>>;
    try {
      r = await changeStatus(admin, id, to as OrderStatus, note);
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
