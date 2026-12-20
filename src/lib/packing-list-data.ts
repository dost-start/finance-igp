import "server-only";
import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { formatAddress } from "@/lib/address";
import { PACKING_LIMIT, packingStatuses, type PackingFilters, type PackingLine } from "@/lib/packing-list";

export type PackingOrder = {
  id: string;
  orderId: string;
  buyerName: string;
  contactNumber: string;
  address: string;
  landmark: string;
  batch: string | null;
  status: string;
  items: PackingLine[];
};

export async function loadPacking(f: PackingFilters): Promise<{ orders: PackingOrder[]; limited: boolean; batches: string[] }> {
  const db = getDb();
  const statuses = packingStatuses(f);
  const where = and(inArray(schema.orders.status, statuses), f.batch ? eq(schema.orders.productionBatch, f.batch) : undefined);
  // One extra row tells us whether the limit was reached.
  const [rows, batchRows] = await Promise.all([
    db.select().from(schema.orders).where(where).orderBy(asc(schema.orders.createdAt)).limit(PACKING_LIMIT + 1),
    db.selectDistinct({ batch: schema.orders.productionBatch }).from(schema.orders).where(and(inArray(schema.orders.status, ["payment_confirmation", "in_production"]), isNotNull(schema.orders.productionBatch))).orderBy(asc(schema.orders.productionBatch)),
  ]);
  const limited = rows.length > PACKING_LIMIT;
  const kept = rows.slice(0, PACKING_LIMIT);
  const items = kept.length
    ? await db
        .select({ orderUuid: schema.orderItems.orderUuid, code: schema.products.code, name: schema.products.name, size: schema.orderItems.size, quantity: schema.orderItems.quantity, selection: schema.orderItems.selection })
        .from(schema.orderItems)
        .innerJoin(schema.products, eq(schema.products.id, schema.orderItems.productId))
        .where(inArray(schema.orderItems.orderUuid, kept.map((o) => o.id)))
    : [];
  const orders = kept.map((o) => ({
    id: o.id,
    orderId: o.orderId,
    buyerName: o.buyerName,
    contactNumber: o.contactNumber,
    address: formatAddress(o),
    landmark: o.homeLandmark,
    batch: o.productionBatch,
    status: o.status,
    items: items.filter((i) => i.orderUuid === o.id).map((i) => ({ code: i.code, name: i.name, size: i.size, quantity: i.quantity, selection: i.selection })),
  }));
  return { orders, limited, batches: batchRows.map((b) => b.batch).filter((b): b is string => !!b) };
}
