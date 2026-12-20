"use client";

import { startTransition, useActionState } from "react";
import { editFulfillmentRecords, type StepState } from "@/app/admin/fulfillment-actions";
import { COURIERS } from "@/lib/order-details";
import { buttonClass, fieldClass, hintClass } from "./fulfillment-fields";

// Fixes a typo in what was recorded. Not a status change: the buyer is not emailed.
export function RecordsEditForm({ orderUuid, shipped, batch, courier, trackingNumber, trackingLink }: { orderUuid: string; shipped: boolean; batch: string; courier: string; trackingNumber: string; trackingLink: string }) {
  const [state, action, pending] = useActionState<StepState, FormData>(editFulfillmentRecords.bind(null, orderUuid), null);
  return (
    <details className="mt-4">
      <summary className="cursor-pointer rounded-xl py-1 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700">Fix a typo</summary>
      <form
        onSubmit={(e) => {
          // Not the action prop: React would clear the fields after every reply, even one that reports a problem.
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
        className="mt-3 space-y-3"
      >
        <div>
          <label htmlFor="fix-batch" className="text-sm font-medium">
            Production batch
          </label>
          <input id="fix-batch" name="productionBatch" defaultValue={batch} maxLength={60} autoComplete="off" className={fieldClass} />
        </div>
        {shipped && (
          <>
            <div>
              <label htmlFor="fix-courier" className="text-sm font-medium">
                Courier
              </label>
              <select id="fix-courier" name="courier" defaultValue={courier} className={fieldClass}>
                {!(COURIERS as readonly string[]).includes(courier) && <option value="">Choose a courier</option>}
                {COURIERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fix-number" className="text-sm font-medium">
                Tracking number
              </label>
              <input id="fix-number" name="trackingNumber" defaultValue={trackingNumber} maxLength={80} autoComplete="off" className={`${fieldClass} font-mono`} />
            </div>
            <div>
              <label htmlFor="fix-link" className="text-sm font-medium">
                Courier tracking link <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
              </label>
              <input id="fix-link" name="trackingLink" type="url" inputMode="url" defaultValue={trackingLink} maxLength={500} autoComplete="off" placeholder="https://" className={fieldClass} />
            </div>
          </>
        )}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        <p className={hintClass}>Saved in the audit log. The buyer is not emailed and the status does not change.</p>
        {state && (
          <p role={state.ok ? "status" : "alert"} className={`text-sm font-medium ${state.ok ? "text-emerald-800 dark:text-emerald-300" : "text-red-800 dark:text-red-300"}`}>
            {state.message}
          </p>
        )}
      </form>
    </details>
  );
}
