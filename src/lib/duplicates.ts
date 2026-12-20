import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import type { OrderStatus } from "@/db/schema";

// The same normalising as normalizeReference in src/lib/ocr/parse.ts (letters and digits only,
// look-alike characters equal), written in SQL so the database can compare references.
const normalized = (column: string) => sql.raw(`translate(upper(regexp_replace(${column}, '[^A-Za-z0-9]', '', 'g')), 'OQDIL', '00011')`);

export type DuplicateOrder = { id: string; orderId: string; status: OrderStatus };

// Other orders whose receipt used the same reference number: the same payment may be claimed twice. A receipt
// another order replaced still counts. Each order is listed once, however many of its receipts match.
export async function findDuplicateReferences(orderUuid: string): Promise<DuplicateOrder[]> {
  const rows = await getDb().execute<{ id: string; order_id: string; status: OrderStatus }>(sql`
    with mine as (
      select ${normalized("reference_number")} as ref from payment_proofs where order_uuid = ${orderUuid}
    )
    select o.id, o.order_id, o.status
    from orders o, mine
    where o.id <> ${orderUuid}
      and length(mine.ref) >= 4
      and (
        exists (select 1 from payment_proofs other where other.order_uuid = o.id and ${normalized("other.reference_number")} = mine.ref)
        or exists (select 1 from replaced_receipts other where other.order_uuid = o.id and ${normalized("other.reference_number")} = mine.ref)
      )
    order by o.created_at
    limit 10
  `);
  return rows.map((r) => ({ id: r.id, orderId: r.order_id, status: r.status }));
}
