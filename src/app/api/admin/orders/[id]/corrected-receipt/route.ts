import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getAdmin, writeAudit } from "@/lib/admin";
import { CHANNEL_KEY, IMAGE_EXTENSION, MAX_RECEIPT_BYTES, checkReceipt, referenceSchema, sameOrigin } from "@/lib/receipt";
import { getFileStore } from "@/lib/storage";

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

class Stale extends Error {}

// Finance attaches the receipt a buyer sent through the ticket form to a Payment Rejected order. A route
// handler (not a server action) so the image is not held to the action body limit; it checks the admin and
// the origin like the other admin routes, and validates the file exactly as the buyer's upload does.
// No email goes out: the buyer already knows they were asked for a new receipt.
export async function POST(request: Request, ctx: RouteContext<"/api/admin/orders/[id]/corrected-receipt">) {
  if (!sameOrigin(request)) return reply(403, { error: "forbidden" });
  const admin = await getAdmin();
  if (!admin) return reply(401, { error: "sign_in", message: "Sign in again to continue." });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return reply(404, { error: "not_found" });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply(400, { error: "bad_request", message: "The upload did not arrive. Please try again." });
  }
  const channelKey = String(form.get("channel") ?? "");
  const reference = referenceSchema.safeParse(String(form.get("reference") ?? ""));
  const file = form.get("receipt");
  if (!CHANNEL_KEY.test(channelKey)) return reply(422, { error: "channel", message: "Choose the payment channel." });
  if (!reference.success) return reply(422, { error: "reference", message: reference.error.issues[0].message });
  if (!(file instanceof File)) return reply(422, { error: "no_file", message: "Choose the receipt image." });
  if (file.size > MAX_RECEIPT_BYTES) return reply(413, { error: "too_large", message: "That image is too large (4 MB at most). Try a screenshot." });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkReceipt(bytes);
  if (!check.ok) return reply(415, { error: check.reason, message: "Upload a JPG, PNG or WebP image of the receipt." });

  const db = getDb();
  const [order] = await db.select({ id: schema.orders.id, orderId: schema.orders.orderId, status: schema.orders.status }).from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (!order) return reply(404, { error: "not_found" });
  if (order.status !== "payment_rejected") return reply(409, { error: "changed", message: "This order is no longer Payment Rejected. Reload the page." });
  const [channel] = await db
    .select({ key: schema.paymentChannels.key })
    .from(schema.paymentChannels)
    .where(and(eq(schema.paymentChannels.key, channelKey), eq(schema.paymentChannels.active, true)))
    .limit(1);
  if (!channel) return reply(422, { error: "channel", message: "Choose the payment channel." });

  const store = getFileStore();
  let fileId: string;
  try {
    fileId = await store.put({ name: `${order.orderId}-corrected.${IMAGE_EXTENSION[check.mime]}`, mime: check.mime, bytes });
  } catch {
    console.error("corrected receipt upload failed");
    return reply(502, { error: "storage_unavailable", message: "The receipt could not be stored. Nothing was changed. Please try again." });
  }

  try {
    await db.transaction(async (tx) => {
      // Guarded by the current status, so two admins cannot both replace the same receipt.
      const moved = await tx
        .update(schema.orders)
        .set({ status: "pending_payment" })
        .where(and(eq(schema.orders.id, id), eq(schema.orders.status, "payment_rejected")))
        .returning({ id: schema.orders.id });
      if (moved.length === 0) throw new Stale();
      const [old] = await tx.select().from(schema.paymentProofs).where(eq(schema.paymentProofs.orderUuid, id)).for("update").limit(1);
      if (!old) throw new Error("order has no receipt to replace");
      await tx.insert(schema.replacedReceipts).values({
        orderUuid: id,
        channel: old.channel,
        referenceNumber: old.referenceNumber,
        driveFileId: old.driveFileId,
        ocrAmount: old.ocrAmount,
        ocrReference: old.ocrReference,
        ocrResult: old.ocrResult,
        submittedAt: old.createdAt,
        replacedBy: admin.id,
      });
      // The one current receipt per order is updated in place, never a second row.
      await tx
        .update(schema.paymentProofs)
        .set({ channel: channel.key, referenceNumber: reference.data, driveFileId: fileId, ocrAmount: null, ocrReference: null, ocrResult: "not_checked", verifiedBy: null, createdAt: new Date() })
        .where(eq(schema.paymentProofs.orderUuid, id));
      await tx.insert(schema.statusEvents).values({ orderUuid: id, status: "pending_payment", changedBy: admin.id, note: "Corrected receipt added by finance" });
      await writeAudit(tx, { adminId: admin.id, action: "receipt.replace", orderUuid: id, before: { status: "payment_rejected", reference: old.referenceNumber }, after: { status: "pending_payment", reference: reference.data, channel: channel.key } });
    });
  } catch (e) {
    // The transaction rolled back, so the order is exactly as it was. Remove the file that nothing points to.
    if (store.remove) await store.remove(fileId).catch(() => console.error("could not remove an orphaned receipt file"));
    if (e instanceof Stale) return reply(409, { error: "changed", message: "This order is no longer Payment Rejected. Reload the page." });
    console.error("saving corrected receipt failed");
    return reply(500, { error: "server", message: "Something went wrong and nothing was changed. Please try again." });
  }
  return reply(200, { ok: true });
}
