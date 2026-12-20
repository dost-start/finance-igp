import type { schema } from "@/db";
import { manilaToday } from "@/lib/fulfillment-input";
import type { FULFILLMENT_STEPS } from "@/lib/status";
import { FulfillmentStepForm } from "./fulfillment-step-form";

type Order = typeof schema.orders.$inferSelect;

// The next fulfillment step of one order: production, shipping or delivery. Each step has its own form with the
// details finance must record for it.
export function FulfillmentControls({ order, options }: { order: Order; options: readonly (typeof FULFILLMENT_STEPS)[number][] }) {
  if (options.length === 0) return null;
  const today = manilaToday();
  return (
    <div className="space-y-4">
      {options.map((s) => (
        <FulfillmentStepForm key={s} orderUuid={order.id} step={s} today={today} />
      ))}
    </div>
  );
}
