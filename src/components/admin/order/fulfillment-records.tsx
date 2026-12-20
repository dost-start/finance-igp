import type { schema } from "@/db";
import { RECORD_STATUSES, SHIPPED_STATUSES } from "@/lib/fulfillment-input";
import { RecordsEditForm } from "./fulfillment-records-edit";

type Order = typeof schema.orders.$inferSelect;

// What was recorded about production, shipping and delivery. Nothing is shown when nothing was recorded.
export function FulfillmentRecords({ order }: { order: Order }) {
  const rows: [string, string, boolean?][] = [];
  if (order.productionBatch) rows.push(["Production batch", order.productionBatch]);
  if (order.courier) rows.push(["Courier", order.courier]);
  if (order.trackingNumber) rows.push(["Tracking number", order.trackingNumber, true]);
  if (order.trackingLink) rows.push(["Tracking link", order.trackingLink]);
  if (order.deliveryNote) rows.push(["Delivery note (internal)", order.deliveryNote]);
  if (order.deliveredAt) rows.push(["Delivered on", new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "Asia/Manila" }).format(order.deliveredAt)]);
  const editable = RECORD_STATUSES.includes(order.status);
  if (rows.length === 0 && !editable) return null;
  return (
    <section aria-labelledby="fulfillment-heading" className="lift-card rounded-2xl border border-zinc-200/70 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 id="fulfillment-heading" className="text-lg font-extrabold tracking-tight">
        Production and shipping
      </h2>
      {rows.length > 0 ? (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {rows.map(([k, v, mono]) => (
            <div key={k} className="contents">
              <dt className="text-zinc-500 dark:text-zinc-400">{k}</dt>
              <dd className={`min-w-0 break-words font-medium ${mono ? "font-mono" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">Nothing recorded yet.</p>
      )}
      {editable && (
        <RecordsEditForm
          orderUuid={order.id}
          shipped={SHIPPED_STATUSES.includes(order.status)}
          batch={order.productionBatch ?? ""}
          courier={order.courier ?? ""}
          trackingNumber={order.trackingNumber ?? ""}
          trackingLink={order.trackingLink ?? ""}
        />
      )}
    </section>
  );
}
