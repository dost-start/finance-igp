"use client";

import { startTransition, useActionState, useId, useState, type FormEvent } from "react";
import { recordFoundMoney, type MoneyFormState } from "@/app/admin/actions";
import { formatPeso, parsePesos, pesosField } from "@/lib/money";

// For an order canceled as "no money received" whose payment turned up afterwards. Recording the amount opens
// the normal refund steps. Starts empty, not with the total, so finance types what actually came in.
export function FoundMoneyForm({ orderUuid, totalCentavos }: { orderUuid: string; totalCentavos: number }) {
  const [state, action, pending] = useActionState<MoneyFormState, FormData>(recordFoundMoney.bind(null, orderUuid), { error: null });
  const [amount, setAmount] = useState("");
  const uid = useId();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const centavos = parsePesos(amount);
    // A wrong amount is left for the server to explain beside the form.
    if (centavos && !window.confirm(`Record that ${formatPeso(centavos)} was received for this order? Check the amount: it is the most that can be refunded.`)) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <details className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
      <summary className="cursor-pointer text-sm font-medium">Money was found later</summary>
      <form onSubmit={submit} className="mt-3 space-y-3" aria-describedby={state.error ? `${uid}-error` : undefined}>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Use this if the payment turned up after the order was canceled as &ldquo;no money received&rdquo;. It opens the refund steps.</p>
        <div>
          <label htmlFor={`${uid}-amount`} className="text-sm font-medium">
            Amount found (pesos)
          </label>
          <input
            id={`${uid}-amount`}
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            required
            placeholder={pesosField(totalCentavos)}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-describedby={`${uid}-hint`}
            className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950"
          />
          <p id={`${uid}-hint`} className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Order total is {formatPeso(totalCentavos)}. Type what actually came in.
          </p>
        </div>
        {state.error && (
          <p id={`${uid}-error`} role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {state.error}
          </p>
        )}
        <button type="submit" disabled={pending} className="w-full rounded-full border border-zinc-400 px-4 py-2.5 text-sm font-semibold hover:bg-zinc-100 disabled:cursor-wait disabled:opacity-60 dark:border-zinc-600 dark:hover:bg-zinc-800">
          {pending ? "Saving…" : "Record the money"}
        </button>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Recorded in the audit log with your name. The buyer is emailed when you start the refund.</p>
      </form>
    </details>
  );
}
