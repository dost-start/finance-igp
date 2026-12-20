"use client";

import { startTransition, useActionState } from "react";
import { moveFulfillmentStep, type StepState } from "@/app/admin/fulfillment-actions";
import { COURIERS } from "@/lib/order-details";
import { STATUS_LABEL } from "@/lib/status";
import { buttonClass, fieldClass, hintClass } from "./fulfillment-fields";

type Step = "in_production" | "out_for_shipping" | "received_successfully";

function Field({ id, label, optional, hint, children }: { id: string; label: string; optional?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label} {optional && <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
    </div>
  );
}

// One form per next step. A problem shows beside the button and everything typed stays (the form is not reset).
export function FulfillmentStepForm({ orderUuid, step, today }: { orderUuid: string; step: Step; today: string }) {
  const [state, action, pending] = useActionState<StepState, FormData>(moveFulfillmentStep.bind(null, orderUuid, step), null);
  const id = (n: string) => `${step}-${n}`;
  return (
    <form
      onSubmit={(e) => {
        // Not the action prop: React would clear the fields after every reply, even one that reports a problem.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <h3 className="text-sm font-bold">Move to {STATUS_LABEL[step]}</h3>
      {step === "in_production" && (
        <Field id={id("batch")} label="Production batch" optional hint="For example Batch 2. Shown on the packing list and in the buyer's email.">
          <input id={id("batch")} name="productionBatch" maxLength={60} autoComplete="off" aria-describedby={id("batch-hint")} className={fieldClass} />
        </Field>
      )}
      {step === "out_for_shipping" && (
        <>
          <Field id={id("courier")} label="Courier">
            <select id={id("courier")} name="courier" required defaultValue="" className={fieldClass}>
              <option value="" disabled>
                Choose a courier
              </option>
              {COURIERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field id={id("number")} label="Tracking number">
            <input id={id("number")} name="trackingNumber" required maxLength={80} autoComplete="off" className={`${fieldClass} font-mono`} />
          </Field>
          <Field id={id("link")} label="Courier tracking link" optional hint="Must start with https://. The buyer can open it from their tracking page.">
            <input id={id("link")} name="trackingLink" type="url" inputMode="url" maxLength={500} autoComplete="off" placeholder="https://" aria-describedby={id("link-hint")} className={fieldClass} />
          </Field>
        </>
      )}
      {step === "received_successfully" && (
        <>
          <Field id={id("dnote")} label="Delivery note" hint="How delivery was confirmed, such as a rider message or the buyer's reply. Internal: the buyer never sees it.">
            <textarea id={id("dnote")} name="deliveryNote" required rows={2} maxLength={300} aria-describedby={id("dnote-hint")} className={fieldClass} />
          </Field>
          <Field id={id("date")} label="Delivery date" hint="Manila time. Not a future date.">
            <input id={id("date")} name="deliveredAt" type="date" required defaultValue={today} max={today} aria-describedby={id("date-hint")} className={fieldClass} />
          </Field>
        </>
      )}
      <Field id={id("note")} label="Note for the buyer" optional hint="Shown in the buyer's email.">
        <textarea id={id("note")} name="note" rows={2} maxLength={300} aria-describedby={id("note-hint")} className={fieldClass} />
      </Field>
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving…" : `Move to ${STATUS_LABEL[step]}`}
      </button>
      <p className={hintClass}>The buyer is emailed about the new status.</p>
      {state && !state.ok && (
        <p role="alert" className="text-sm font-medium text-red-800 dark:text-red-300">
          {state.message}
        </p>
      )}
    </form>
  );
}
