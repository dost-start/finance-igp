import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { CorrectedReceiptForm } from "./corrected-receipt-form";

type Order = typeof schema.orders.$inferSelect;

// On a rejected order: finance attaches the receipt the buyer sent through the ticket form.
export async function CorrectedReceipt({ order }: { order: Order }) {
  const channels = await getDb()
    .select({ key: schema.paymentChannels.key, label: schema.paymentChannels.label })
    .from(schema.paymentChannels)
    .where(eq(schema.paymentChannels.active, true))
    .orderBy(asc(schema.paymentChannels.sortOrder));
  return <CorrectedReceiptForm orderUuid={order.id} channels={channels} />;
}
