import { StatusBadge } from "@/components/admin/status-badge";
import { STATUS_LABEL } from "@/lib/status";
import type { TrackedOrder } from "@/lib/tracking-view";

export function TrackingResult({ order }: { order: TrackedOrder }) {
  return (
    <section aria-live="polite" className="max-w-xl rounded-lg border border-zinc-200 p-6 dark:border-zinc-800">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">Order ID</p>
      <p className="font-mono text-2xl font-semibold tracking-tight">{order.orderId}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <StatusBadge status={order.status} />
      </div>
      {order.text && <p className="mt-3 leading-7">{order.text}</p>}

      {order.shipping && (
        <>
          <h2 className="mt-6 text-sm font-semibold">Shipment</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-zinc-500 dark:text-zinc-400">Courier</dt>
            <dd className="font-medium">{order.shipping.courier}</dd>
            <dt className="text-zinc-500 dark:text-zinc-400">Tracking number</dt>
            <dd className="break-all font-mono font-medium">{order.shipping.trackingNumber}</dd>
          </dl>
          {order.shipping.trackingLink && (
            <p className="mt-2 text-sm">
              <a href={order.shipping.trackingLink} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">
                Track with {order.shipping.courier} (opens in a new tab)
              </a>
            </p>
          )}
        </>
      )}

      <h2 className="mt-6 text-sm font-semibold">Progress</h2>
      <ol className="mt-2 space-y-2 text-sm">
        {order.timeline.map((e, n) => (
          <li key={n} className="flex flex-wrap gap-x-3">
            <span className="w-44 text-zinc-500 dark:text-zinc-400">{e.at}</span>
            <span className="font-medium">{STATUS_LABEL[e.status]}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs text-zinc-500 dark:text-zinc-400">Questions? Use the merch ticket form linked in your emails. This page is read-only.</p>
    </section>
  );
}
