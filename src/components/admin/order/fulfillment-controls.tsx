import type { schema } from "@/db";
import { StatusControl } from "@/components/admin/status-control";
import type { FULFILLMENT_STEPS } from "@/lib/status";

type Order = typeof schema.orders.$inferSelect;

// The next fulfillment step of one order: production, shipping or delivery.
export function FulfillmentControls({ order, options }: { order: Order; options: readonly (typeof FULFILLMENT_STEPS)[number][] }) {
  if (options.length === 0) return null;
  return <StatusControl orderUuid={order.id} options={options} />;
}
