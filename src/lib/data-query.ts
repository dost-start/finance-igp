import "server-only";
import { and, gte, inArray, lt, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { summarize, type DataRange, type DataSummary } from "./data-tab";
import { PAID_STATUSES, regionLabel } from "./shop-audit";
import { yearLevelLabel } from "./year-level";

// Reads the paid orders placed in the range and their items, then adds them up (src/lib/data-tab.ts). Read-only.
export async function loadDataSummary(range: DataRange): Promise<DataSummary> {
  const db = getDb();
  const where = and(inArray(schema.orders.status, [...PAID_STATUSES]), gte(schema.orders.createdAt, range.start), lt(schema.orders.createdAt, range.end));
  const [orders, items] = await Promise.all([
    db
      .select({
        id: schema.orders.id,
        createdAt: schema.orders.createdAt,
        totalCentavos: schema.orders.totalCentavos,
        regionCode: schema.orders.regionCode,
        addressRegion: schema.orders.addressRegion,
        yearLevel: schema.orders.yearLevel,
      })
      .from(schema.orders)
      .where(where),
    db
      .select({
        orderUuid: schema.orderItems.orderUuid,
        product: schema.products.name,
        quantity: schema.orderItems.quantity,
        unitPriceCentavos: schema.orderItems.unitPriceCentavos,
      })
      .from(schema.orderItems)
      .innerJoin(schema.orders, eq(schema.orders.id, schema.orderItems.orderUuid))
      .innerJoin(schema.products, eq(schema.products.id, schema.orderItems.productId))
      .where(where),
  ]);
  return summarize(
    orders.map((o) => ({ id: o.id, createdAt: o.createdAt, totalCentavos: o.totalCentavos, region: regionLabel(o.addressRegion, o.regionCode), yearLevel: yearLevelLabel(o.yearLevel) })),
    items,
    range,
  );
}
