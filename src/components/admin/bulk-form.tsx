"use client";

import { useActionState, useEffect, useRef, useState, startTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { bulkSetStatus, type BulkState } from "@/app/admin/fulfillment-actions";
import { COURIERS } from "@/lib/order-details";
import { BULK_SET_BATCH, trackingFieldName } from "@/lib/fulfillment-input";
import { FULFILLMENT_STEPS, STATUS_LABEL } from "@/lib/status";

const field = "mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950";

function Apply({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || count === 0}
      className="rounded-full bg-sky-800 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {pending ? "Updating…" : `Update ${count} selected`}
    </button>
  );
}

// Wraps the order table. Tick orders, choose the next status, add an optional note, and every
// selected order moves and its buyer is emailed. The table itself is rendered on the server.
export function BulkForm({ children, today }: { children: ReactNode; today: string }) {
  const [state, dispatch] = useActionState<BulkState, FormData>(bulkSetStatus, null);
  const [selected, setSelected] = useState<{ id: string; orderId: string }[]>([]);
  const [to, setTo] = useState("");
  const count = selected.length;
  const form = useRef<HTMLFormElement>(null);

  // After a successful update the ticks are cleared. A refused one (no status chosen, no reason to
  // cancel) keeps the selection, so a long selection is never lost to a typo.
  useEffect(() => {
    const f = form.current;
    if (state?.ok && f) {
      // Real clicks, so the selected count updates through the form's own change handler.
      for (const box of f.querySelectorAll<HTMLInputElement>('input[name="ids"]:checked')) box.click();
      f.reset();
      setTo("");
    }
  }, [state]);

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
      onChange={(e) =>
        setSelected([...e.currentTarget.querySelectorAll<HTMLInputElement>('input[name="ids"]:checked')].map((b) => ({ id: b.value, orderId: b.dataset.orderId ?? b.value })))
      }
    >
      {children}

      {count === 0 && !state && <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">Tick orders to update them together.</p>}
      <div hidden={count === 0 && !state} className="sticky bottom-0 mt-4 rounded-2xl border border-zinc-300 bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-950">
        <fieldset className="grid gap-3 sm:grid-cols-[14rem_1fr_auto] sm:items-end">
          <legend className="mb-2 text-sm font-semibold">Update selected orders</legend>
          <div>
            <label htmlFor="bulk-to" className="text-sm font-medium">
              Move to
            </label>
            <select id="bulk-to" name="to" value={to} onChange={(e) => setTo(e.target.value)} className={field}>
              <option value="" disabled>
                Choose a status
              </option>
              {FULFILLMENT_STEPS.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
              <option value={BULK_SET_BATCH}>Set production batch only (no status change)</option>
            </select>
          </div>
          <div>
            <label htmlFor="bulk-note" className="text-sm font-medium">
              Note for the buyers <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </label>
            <input id="bulk-note" name="note" maxLength={300} autoComplete="off" disabled={to === BULK_SET_BATCH} className={field} />
          </div>
          <Apply count={count} />
          {(to === "in_production" || to === BULK_SET_BATCH) && (
            <div className="sm:col-span-3">
              <label htmlFor="bulk-batch" className="text-sm font-medium">
                Production batch {to === "in_production" && <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>}
              </label>
              <input id="bulk-batch" name="productionBatch" maxLength={60} autoComplete="off" required={to === BULK_SET_BATCH} className={field} />
              {to === BULK_SET_BATCH && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Only orders In Production take a batch. Their status stays the same and buyers are not emailed.</p>}
            </div>
          )}
          {to === "out_for_shipping" && (
            <div className="space-y-3 sm:col-span-3">
              <div className="sm:max-w-xs">
                <label htmlFor="bulk-courier" className="text-sm font-medium">
                  Courier (for all selected orders)
                </label>
                <select id="bulk-courier" name="courier" defaultValue="" className={field}>
                  <option value="" disabled>
                    Choose a courier
                  </option>
                  {COURIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {selected.map((o) => (
                  <div key={o.id}>
                    <label htmlFor={`bulk-trk-${o.id}`} className="text-sm font-medium">
                      Tracking number for <span className="font-mono">{o.orderId}</span>
                    </label>
                    <input id={`bulk-trk-${o.id}`} name={trackingFieldName(o.id)} maxLength={80} autoComplete="off" className={`${field} font-mono`} />
                  </div>
                ))}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">An order with no tracking number is skipped and listed. The rest still go through.</p>
            </div>
          )}
          {to === "received_successfully" && (
            <div className="grid gap-3 sm:col-span-3 sm:grid-cols-[1fr_12rem]">
              <div>
                <label htmlFor="bulk-dnote" className="text-sm font-medium">
                  Delivery note (for all selected orders)
                </label>
                <input id="bulk-dnote" name="deliveryNote" maxLength={300} autoComplete="off" aria-describedby="bulk-dnote-hint" className={field} />
                <p id="bulk-dnote-hint" className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">How delivery was confirmed. Internal: buyers never see it.</p>
              </div>
              <div>
                <label htmlFor="bulk-date" className="text-sm font-medium">
                  Delivery date
                </label>
                <input id="bulk-date" name="deliveredAt" type="date" defaultValue={today} max={today} className={field} />
              </div>
            </div>
          )}
        </fieldset>
        <div role="status" className="mt-3 text-sm">
          {state && (
            <>
              <p className={state.ok ? "font-medium text-emerald-800 dark:text-emerald-300" : "font-medium text-red-800 dark:text-red-300"}>{state.message}</p>
              {state.skipped && state.skipped.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-zinc-600 dark:text-zinc-400">
                  {state.skipped.slice(0, 10).map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                  {state.skipped.length > 10 && <li>and {state.skipped.length - 10} more</li>}
                </ul>
              )}
            </>
          )}
        </div>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Payments are confirmed or rejected one at a time, on each order&apos;s page. Greyed-out boxes are orders with no status to move to here. Orders that can&apos;t make the move are skipped and listed here. Delivery notes and batches stay internal except the batch in the production email.</p>
      </div>
    </form>
  );
}
