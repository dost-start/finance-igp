"use client";

import { useActionState, useId, useState, type FormEvent, type ReactNode } from "react";
import { submitMoneyStatus, type MoneyFormState } from "@/app/admin/actions";
import type { schema } from "@/db";
import { formatPeso, manilaToday, parsePesos, pesosField } from "@/lib/money";
import { refundCeiling } from "@/lib/order-details";
import { STATUS_LABEL, type MONEY_STEPS } from "@/lib/status";

type Order = typeof schema.orders.$inferSelect;
type Step = (typeof MONEY_STEPS)[number];

const input =
  "mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950";
const hint = "mt-1 text-xs text-zinc-500 dark:text-zinc-400";

// Canceling an order and the two refund steps. Each step has its own form with the details finance must
// record (src/lib/order-details.ts). A problem shows beside the form and nothing typed is lost.
export function MoneyControls({ order, options }: { order: Order; options: readonly Step[] }) {
  if (options.length === 0) return null;
  return (
    <div className="space-y-6">
      {options.map((s) => (
        <MoneyForm key={s} order={order} to={s} />
      ))}
    </div>
  );
}

function MoneyForm({ order, to }: { order: Order; to: Step }) {
  const [state, action, pending] = useActionState<MoneyFormState, FormData>(submitMoneyStatus.bind(null, order.id, to), { error: null, values: {} });
  const ceiling = refundCeiling(order.amountReceivedCentavos, order.totalCentavos);
  const [reason, setReason] = useState("");
  const [received, setReceived] = useState<"" | "yes" | "no">("");
  const [amount, setAmount] = useState(pesosField(order.totalCentavos));
  const [refundAmount, setRefundAmount] = useState(pesosField(order.refundCentavos ?? ceiling));
  const [refundReason, setRefundReason] = useState(order.refundReason ?? "");
  const [payoutReference, setPayoutReference] = useState("");
  const [refundedOn, setRefundedOn] = useState("");
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const errorId = id("error");

  const refundNow = parsePesos(refundAmount);
  const lower = refundNow !== null && refundNow < ceiling;

  function confirmCancel(e: FormEvent<HTMLFormElement>) {
    if (to === "canceled" && !window.confirm("Cancel this order? The buyer is emailed the reason. This cannot be undone with a button; only a status correction can reverse it.")) e.preventDefault();
  }

  const body: ReactNode =
    to === "canceled" ? (
      <>
        <div>
          <label htmlFor={id("reason")} className="text-sm font-medium">
            Reason for canceling <span className="font-normal text-zinc-500 dark:text-zinc-400">(required)</span>
          </label>
          <textarea id={id("reason")} name="reason" rows={2} maxLength={300} required value={reason} onChange={(e) => setReason(e.target.value)} className={input} aria-describedby={id("reason-hint")} />
          <p id={id("reason-hint")} className={hint}>
            The buyer reads this in the email.
          </p>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Was any money received for this order?</legend>
          <div className="mt-1.5 flex gap-5 text-sm">
            {(["no", "yes"] as const).map((v) => (
              <label key={v} className="flex items-center gap-2">
                <input type="radio" name="received" value={v} required checked={received === v} onChange={() => setReceived(v)} className="size-4" />
                {v === "no" ? "No" : "Yes"}
              </label>
            ))}
          </div>
        </fieldset>
        {received === "yes" && (
          <div>
            <label htmlFor={id("amount")} className="text-sm font-medium">
              Amount received (pesos)
            </label>
            <input id={id("amount")} name="amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} aria-describedby={id("amount-hint")} />
            <p id={id("amount-hint")} className={hint}>
              Order total is {formatPeso(order.totalCentavos)}. Change it if the buyer paid a different amount.
            </p>
          </div>
        )}
      </>
    ) : to === "refund_in_process" ? (
      <>
        <div>
          <label htmlFor={id("refundAmount")} className="text-sm font-medium">
            Refund amount (pesos)
          </label>
          <input id={id("refundAmount")} name="refundAmount" inputMode="decimal" autoComplete="off" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className={input} aria-describedby={id("ra-hint")} />
          <p id={id("ra-hint")} className={hint}>
            {order.amountReceivedCentavos != null ? `Amount received: ${formatPeso(ceiling)}.` : `No amount was recorded, so the order total is used: ${formatPeso(ceiling)}.`} The refund cannot be more than this.
          </p>
        </div>
        {lower && (
          <div>
            <label htmlFor={id("refundReason")} className="text-sm font-medium">
              Why is the refund lower? <span className="font-normal text-zinc-500 dark:text-zinc-400">(required)</span>
            </label>
            <textarea id={id("refundReason")} name="refundReason" rows={2} maxLength={300} required value={refundReason} onChange={(e) => setRefundReason(e.target.value)} className={input} />
            <p className={hint}>The buyer reads this in the email.</p>
          </div>
        )}
      </>
    ) : (
      <>
        <div>
          <p className="text-sm font-medium">Refund amount</p>
          <p className="mt-1 text-sm">{order.refundCentavos != null ? formatPeso(order.refundCentavos) : "Not recorded"}</p>
        </div>
        <div>
          <label htmlFor={id("payout")} className="text-sm font-medium">
            Payout reference
          </label>
          <input id={id("payout")} name="payoutReference" required maxLength={100} autoComplete="off" value={payoutReference} onChange={(e) => setPayoutReference(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor={id("date")} className="text-sm font-medium">
            Date sent
          </label>
          <input id={id("date")} name="refundedOn" type="date" required max={manilaToday()} value={refundedOn} onChange={(e) => setRefundedOn(e.target.value)} className={input} />
        </div>
      </>
    );

  // Keep what was typed visible after a problem (the server echoes the form; local state already holds it).
  void state.values;
  const danger = to === "canceled";
  return (
    <form action={action} onSubmit={confirmCancel} className="space-y-3" aria-describedby={state.error ? errorId : undefined}>
      <h3 className="text-sm font-bold">{danger ? "Cancel this order" : STATUS_LABEL[to]}</h3>
      {body}
      {state.error && (
        <p id={errorId} role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`w-full rounded-xl border px-4 py-2.5 text-sm font-medium disabled:cursor-wait disabled:opacity-60 ${
          danger ? "border-red-700 text-red-800 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950" : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        }`}
      >
        {pending ? "Saving…" : danger ? "Cancel order" : `Move to ${STATUS_LABEL[to]}`}
      </button>
      <p className={hint}>The buyer is emailed about the new status.</p>
    </form>
  );
}
