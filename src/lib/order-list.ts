import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { PAGE_SIZE, likePattern, statusesForPay, type OrderFilters } from "./order-filters";
import { PAID_STATUSES, TRACKING, type ShopAuditFilters } from "./shop-audit";

// The same normalising as src/lib/duplicates.ts and normalizeReference: letters and digits only,
// look-alike characters equal. One reference number used on two orders is flagged on both, and a receipt that
// another order replaced still counts. Both are EXISTS checks, so an order is never returned twice.
const normalizedOther = sql.raw(`translate(upper(regexp_replace(other.reference_number, '[^A-Za-z0-9]', '', 'g')), 'OQDIL', '00011')`);
const normalizedMine = sql`translate(upper(regexp_replace(${schema.paymentProofs.referenceNumber}, '[^A-Za-z0-9]', '', 'g')), 'OQDIL', '00011')`;

const isDuplicate = sql<boolean>`(
  length(${normalizedMine}) >= 4 and exists (
    select 1 from payment_proofs other
    where other.order_uuid <> ${schema.paymentProofs.orderUuid} and ${normalizedOther} = ${normalizedMine}
  ) or length(${normalizedMine}) >= 4 and exists (
    select 1 from replaced_receipts other
    where other.order_uuid <> ${schema.paymentProofs.orderUuid} and ${normalizedOther} = ${normalizedMine}
  )
)`;

function conditions(f: OrderFilters): SQL | undefined {
  const parts: (SQL | undefined)[] = [];
  if (f.status) parts.push(eq(schema.orders.status, f.status));
  if (f.pay) parts.push(inArray(schema.orders.status, [...statusesForPay(f.pay)]));
  if (f.product) parts.push(sql`exists (select 1 from order_items oi where oi.order_uuid = ${schema.orders.id} and oi.product_id = ${f.product})`);
  if (f.ocr === "attention") parts.push(inArray(schema.paymentProofs.ocrResult, ["mismatch", "unreadable"]));
  else if (f.ocr) parts.push(eq(schema.paymentProofs.ocrResult, f.ocr));
  if (f.duplicate) parts.push(isDuplicate);
  if (f.q) {
    const p = likePattern(f.q);
    parts.push(or(ilike(schema.orders.orderId, p), ilike(schema.orders.submissionReference, p), ilike(schema.orders.buyerName, p), ilike(schema.orders.email, p)));
  }
  return and(...parts);
}

// Orders that need a person come first: reused reference, not matching, unreadable, then the rest
// of the waiting orders (oldest receipt first), then everything already handled (newest first).
const attentionOrder = sql`case when ${schema.orders.status} = 'pending_payment' then (
  case when ${isDuplicate} then 0 when ${schema.paymentProofs.ocrResult} = 'mismatch' then 1 when ${schema.paymentProofs.ocrResult} = 'unreadable' then 2 else 3 end
) else 4 end`;
const waitingSince = sql`case when ${schema.orders.status} = 'pending_payment' then ${schema.paymentProofs.createdAt} end`;

const columns = {
  id: schema.orders.id,
  orderId: schema.orders.orderId,
  buyer: schema.orders.buyerName,
  email: schema.orders.email,
  total: schema.orders.totalCentavos,
  status: schema.orders.status,
  channel: schema.paymentProofs.channel,
  reference: schema.paymentProofs.referenceNumber,
  ocrResult: schema.paymentProofs.ocrResult,
  ocrAmount: schema.paymentProofs.ocrAmount,
  duplicate: isDuplicate,
  // mapWith: a computed column comes back as text unless it is told how to turn it into a date.
  when: sql`coalesce(${schema.paymentProofs.createdAt}, ${schema.orders.createdAt})`.mapWith(schema.orders.createdAt),
};

export type OrderRow = {
  id: string;
  orderId: string;
  buyer: string;
  email: string;
  total: number;
  status: (typeof schema.orders.$inferSelect)["status"];
  channel: string | null;
  reference: string | null;
  ocrResult: (typeof schema.paymentProofs.$inferSelect)["ocrResult"] | null;
  ocrAmount: string | null;
  duplicate: boolean;
  when: Date;
};

export async function listOrders(f: OrderFilters): Promise<{ rows: OrderRow[]; total: number }> {
  const db = getDb();
  const where = conditions(f);
  // One query returns the rows and, on each row, the total number of matches (count over the whole
  // result), so the page needs no second query to count.
  const rows = await db
    .select({ ...columns, matches: sql<number>`count(*) over ()::int` })
    .from(schema.orders)
    .leftJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id))
    .where(where)
    .orderBy(attentionOrder, waitingSince, desc(schema.orders.createdAt))
    .limit(PAGE_SIZE)
    .offset((f.page - 1) * PAGE_SIZE);
  if (rows.length > 0) return { rows: rows as OrderRow[], total: rows[0].matches };
  if (f.page === 1) return { rows: [], total: 0 };
  // A page past the end (an old link): count what exists so the pager can say so.
  const [{ n }] = await db.select({ n: count() }).from(schema.orders).leftJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id)).where(where);
  return { rows: [], total: n };
}

export const EXPORT_LIMIT = 5000;

export type ExportRow = OrderRow & {
  contactNumber: string;
  university: string;
  universityAddress: string;
  yearLevel: string | null;
  homeAddressLink: string;
  homeLandmark: string;
  addressStreet: string | null;
  addressBarangay: string | null;
  addressCity: string | null;
  addressProvince: string | null;
  addressRegion: string | null;
  addressPostal: string | null;
  regionCode: string;
  items: string | null;
  createdAt: Date;
  verifiedBy: string | null;
  submissionReference: string;
  replacedReceipts: number;
  productionBatch: string | null;
  courier: string | null;
  trackingNumber: string | null;
  deliveredAt: Date | null;
  deliveryNote: string | null;
  amountReceivedCentavos: number | null;
  refundCentavos: number | null;
  refundReason: string | null;
  payoutReference: string | null;
  refundedAt: Date | null;
};

// Every column finance needs in a spreadsheet, for the same filters as the list (no paging).
export async function exportOrders(f: OrderFilters): Promise<ExportRow[]> {
  const rows = await getDb()
    .select({
      ...columns,
      contactNumber: schema.orders.contactNumber,
      university: schema.orders.university,
      universityAddress: schema.orders.universityAddress,
      yearLevel: schema.orders.yearLevel,
      homeAddressLink: schema.orders.homeAddressLink,
      homeLandmark: schema.orders.homeLandmark,
      addressStreet: schema.orders.addressStreet,
      addressBarangay: schema.orders.addressBarangay,
      addressCity: schema.orders.addressCity,
      addressProvince: schema.orders.addressProvince,
      addressRegion: schema.orders.addressRegion,
      addressPostal: schema.orders.addressPostal,
      regionCode: schema.orders.regionCode,
      createdAt: schema.orders.createdAt,
      submissionReference: schema.orders.submissionReference,
      replacedReceipts: sql<number>`(select count(*)::int from replaced_receipts r where r.order_uuid = ${schema.orders.id})`,
      productionBatch: schema.orders.productionBatch,
      courier: schema.orders.courier,
      trackingNumber: schema.orders.trackingNumber,
      deliveredAt: schema.orders.deliveredAt,
      deliveryNote: schema.orders.deliveryNote,
      amountReceivedCentavos: schema.orders.amountReceivedCentavos,
      refundCentavos: schema.orders.refundCentavos,
      refundReason: schema.orders.refundReason,
      payoutReference: schema.orders.payoutReference,
      refundedAt: schema.orders.refundedAt,
      verifiedBy: sql<string | null>`(select a.email from admin_accounts a where a.id = ${schema.paymentProofs.verifiedBy})`,
      items: sql<string | null>`(
        select string_agg(p.name || ' (' || case when oi.selection is not null then 'Stickers: ' || (select string_agg(c, ', ' order by c) from jsonb_array_elements_text(oi.selection) c) else oi.size end || ') x' || oi.quantity, '; ' order by p.name)
        from order_items oi join products p on p.id = oi.product_id where oi.order_uuid = ${schema.orders.id}
      )`,
    })
    .from(schema.orders)
    .leftJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id))
    .where(conditions(f))
    .orderBy(desc(schema.orders.createdAt))
    .limit(EXPORT_LIMIT);
  return rows as ExportRow[];
}

export async function productOptions(): Promise<{ id: string; name: string }[]> {
  return getDb().select({ id: schema.products.id, name: schema.products.name }).from(schema.products).orderBy(schema.products.sortOrder);
}

// The two numbers finance looks at first on launch day.
export async function waitingSummary(): Promise<{ waiting: number; attention: number }> {
  const [row] = await getDb()
    .select({
      waiting: sql<number>`count(*) filter (where ${schema.orders.status} = 'pending_payment')::int`,
      attention: sql<number>`count(*) filter (where ${schema.orders.status} = 'pending_payment' and (${schema.paymentProofs.ocrResult} in ('mismatch', 'unreadable') or ${isDuplicate}))::int`,
    })
    .from(schema.orders)
    .leftJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id));
  return { waiting: row?.waiting ?? 0, attention: row?.attention ?? 0 };
}

// The order "Review next order" opens: the waiting order that needs a person most (reused reference, then not
// matching, then unreadable, then the oldest receipt), the same order the list puts first.
export async function nextWaitingId(): Promise<string | null> {
  const [row] = await getDb()
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .leftJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id))
    .where(eq(schema.orders.status, "pending_payment"))
    .orderBy(attentionOrder, waitingSince, desc(schema.orders.createdAt))
    .limit(1);
  return row?.id ?? null;
}

// ---- Shop audit tab (src/lib/shop-audit.ts): paid orders only, read-only, the ten agreed columns. ----
export type AuditRow = {
  id: string;
  orderId: string;
  buyer: string;
  email: string;
  regionCode: string;
  addressRegion: string | null;
  university: string;
  yearLevel: string | null;
  addressStreet: string | null;
  addressBarangay: string | null;
  addressCity: string | null;
  addressProvince: string | null;
  addressPostal: string | null;
  homeAddressLink: string;
  items: string | null;
  total: number;
  reference: string | null;
  status: (typeof schema.orders.$inferSelect)["status"];
};

function auditConditions(f: ShopAuditFilters): SQL | undefined {
  // The paid statuses are always part of the query, so nothing in the address can widen the view.
  const parts: (SQL | undefined)[] = [inArray(schema.orders.status, [...PAID_STATUSES])];
  if (f.tracking) parts.push(inArray(schema.orders.status, [...(TRACKING.find((t) => t.key === f.tracking)?.statuses ?? [])]));
  if (f.region) parts.push(eq(schema.orders.regionCode, f.region));
  if (f.product) parts.push(sql`exists (select 1 from order_items oi where oi.order_uuid = ${schema.orders.id} and oi.product_id = ${f.product})`);
  if (f.ocr === "attention") parts.push(inArray(schema.paymentProofs.ocrResult, ["mismatch", "unreadable"]));
  else if (f.ocr) parts.push(eq(schema.paymentProofs.ocrResult, f.ocr));
  if (f.duplicate) parts.push(isDuplicate);
  if (f.q) {
    const p = likePattern(f.q);
    parts.push(or(ilike(schema.orders.orderId, p), ilike(schema.orders.submissionReference, p), ilike(schema.orders.buyerName, p), ilike(schema.orders.email, p), ilike(schema.paymentProofs.referenceNumber, p)));
  }
  return and(...parts);
}

const auditColumns = {
  id: schema.orders.id,
  orderId: schema.orders.orderId,
  buyer: schema.orders.buyerName,
  email: schema.orders.email,
  regionCode: schema.orders.regionCode,
  addressRegion: schema.orders.addressRegion,
  university: schema.orders.university,
  yearLevel: schema.orders.yearLevel,
  addressStreet: schema.orders.addressStreet,
  addressBarangay: schema.orders.addressBarangay,
  addressCity: schema.orders.addressCity,
  addressProvince: schema.orders.addressProvince,
  addressPostal: schema.orders.addressPostal,
  homeAddressLink: schema.orders.homeAddressLink,
  items: sql<string | null>`(
    select string_agg(p.name || ' (' || case when oi.selection is not null then 'Stickers: ' || (select string_agg(c, ', ' order by c) from jsonb_array_elements_text(oi.selection) c) else oi.size end || ') x' || oi.quantity, '; ' order by p.name)
    from order_items oi join products p on p.id = oi.product_id where oi.order_uuid = ${schema.orders.id}
  )`,
  total: schema.orders.totalCentavos,
  reference: schema.paymentProofs.referenceNumber,
  status: schema.orders.status,
};

// Oldest order first, the order a finance ledger reads in (Order IDs start with the region, so they are
// not in time order). limit null = every row, for the CSV.
export async function listPaidOrders(f: ShopAuditFilters, limit: number | null = PAGE_SIZE): Promise<{ rows: AuditRow[]; total: number }> {
  const db = getDb();
  const where = auditConditions(f);
  const q = db
    .select({ ...auditColumns, matches: sql<number>`count(*) over ()::int` })
    .from(schema.orders)
    .leftJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id))
    .where(where)
    .orderBy(asc(schema.orders.createdAt), asc(schema.orders.orderId));
  const rows = limit === null ? await q.limit(EXPORT_LIMIT) : await q.limit(limit).offset((f.page - 1) * limit);
  if (rows.length > 0 || limit === null || f.page === 1) return { rows: rows as AuditRow[], total: rows[0]?.matches ?? 0 };
  // A page past the end (an old link): count what exists so the pager can lead back.
  const [{ n }] = await db.select({ n: count() }).from(schema.orders).leftJoin(schema.paymentProofs, eq(schema.paymentProofs.orderUuid, schema.orders.id)).where(where);
  return { rows: [], total: n };
}
