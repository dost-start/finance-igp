import type { schema } from "@/db";
import { StatusControl } from "@/components/admin/status-control";
import type { MONEY_STEPS } from "@/lib/status";

type Order = typeof schema.orders.$inferSelect;

// Canceling an order and the two refund steps.
export function MoneyControls({ order, options }: { order: Order; options: readonly (typeof MONEY_STEPS)[number][] }) {
  if (options.length === 0) return null;
  return <StatusControl orderUuid={order.id} options={options} />;
}
