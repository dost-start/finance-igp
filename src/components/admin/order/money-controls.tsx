import type { schema } from "@/db";
import type { MONEY_STEPS } from "@/lib/status";
import { MoneyForm } from "./money-form";

type Order = typeof schema.orders.$inferSelect;

// Canceling an order and the two refund steps, one form each.
export function MoneyControls({ order, options }: { order: Order; options: readonly (typeof MONEY_STEPS)[number][] }) {
  if (options.length === 0) return null;
  const { id, totalCentavos, amountReceivedCentavos, refundCentavos, refundReason } = order;
  return (
    <div className="space-y-6">
      {options.map((s) => (
        <MoneyForm key={s} order={{ id, totalCentavos, amountReceivedCentavos, refundCentavos, refundReason }} to={s} />
      ))}
    </div>
  );
}
