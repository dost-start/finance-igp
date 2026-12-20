import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/admin/loading-skeleton";
import { PrintButton } from "@/components/admin/print-button";
import { requireAdmin } from "@/lib/admin";
import { loadPacking } from "@/lib/packing-list-data";
import { PACKING_LIMIT, PACKING_STATUS_CHOICES, packingTotals, parsePackingFilters } from "@/lib/packing-list";
import { formatPhone } from "@/lib/phone";
import { describeSelection } from "@/lib/sticker-pack";
import { STATUS_LABEL } from "@/lib/status";
import type { OrderStatus } from "@/db/schema";
import "./print.css";

export const metadata: Metadata = { title: "Packing list" };

const fieldClass = "mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950";

async function Packing({ searchParams }: { searchParams: PageProps<"/admin/packing-list">["searchParams"] }) {
  await requireAdmin();
  const f = parsePackingFilters(await searchParams);
  const { orders, limited, batches } = await loadPacking(f);
  const totals = packingTotals(orders);
  const pieces = totals.reduce((n, t) => n + t.quantity, 0);
  const batchOptions = f.batch && !batches.includes(f.batch) ? [f.batch, ...batches] : batches;

  return (
    <>
      <div className="packing-screen-only">
        <Link href="/admin" className="text-sm underline underline-offset-4">
          Back to orders
        </Link>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight">Packing list</h1>
        <form method="get" action="/admin/packing-list" className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[14rem]">
            <label htmlFor="p-status" className="text-sm font-medium">
              Orders in
            </label>
            <select id="p-status" name="status" defaultValue={f.status} className={fieldClass}>
              {PACKING_STATUS_CHOICES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[12rem]">
            <label htmlFor="p-batch" className="text-sm font-medium">
              Production batch
            </label>
            <select id="p-batch" name="batch" defaultValue={f.batch ?? ""} className={fieldClass}>
              <option value="">Any batch</option>
              {batchOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800">
            Apply
          </button>
          <PrintButton />
        </form>
        {limited && (
          <p role="status" className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
            Only the first {PACKING_LIMIT} orders (oldest first) are listed. Pick a production batch to see the rest.
          </p>
        )}
      </div>

      <div className="packing-sheet mt-6 text-sm text-zinc-950 dark:text-zinc-50">
        <h2 className="text-xl font-extrabold tracking-tight">START: COLLECTIONS packing list</h2>
        <p className="mt-1">
          {PACKING_STATUS_CHOICES.find((c) => c.key === f.status)?.label}
          {f.batch ? `, batch ${f.batch}` : ""}. {orders.length} {orders.length === 1 ? "order" : "orders"}, {pieces} {pieces === 1 ? "piece" : "pieces"}.
          {limited ? ` Only the first ${PACKING_LIMIT} orders are listed.` : ""}
        </p>

        {orders.length === 0 ? (
          <p className="mt-6">No orders match. Orders appear here once their payment is confirmed.</p>
        ) : (
          <>
            <h3 className="mt-6 text-base font-bold">Totals for the supplier</h3>
            <table className="mt-2 w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-400">
                  <th className="py-1 pr-3 font-semibold">Code</th>
                  <th className="py-1 pr-3 font-semibold">Product</th>
                  <th className="py-1 pr-3 font-semibold">Size</th>
                  <th className="py-1 text-right font-semibold">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {totals.map((t) => (
                  <tr key={`${t.code}|${t.name}|${t.size}`} className="border-b border-zinc-200">
                    <td className="py-1 pr-3 font-mono">{t.code ?? ""}</td>
                    <td className="py-1 pr-3">{t.name}</td>
                    <td className="py-1 pr-3">{t.size}</td>
                    <td className="py-1 text-right tabular-nums">{t.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-6 space-y-4">
              {orders.map((o) => (
                <article key={o.id} className="packing-order rounded-xl border border-zinc-400 p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="font-mono text-base font-bold">{o.orderId}</h3>
                    <p>
                      {STATUS_LABEL[o.status as OrderStatus]}
                      {o.batch ? ` · Batch ${o.batch}` : " · No batch"}
                    </p>
                  </div>
                  <p className="mt-1 font-semibold">{o.buyerName}</p>
                  <p>{formatPhone(o.contactNumber)}</p>
                  <p className="break-words">{o.address || "No address on file"}</p>
                  {o.landmark && <p className="break-words">Landmark: {o.landmark}</p>}
                  <ul className="mt-3 space-y-1">
                    {o.items.map((i, n) => (
                      <li key={n} className="flex gap-3">
                        <span aria-hidden="true" className="mt-0.5 inline-block size-4 shrink-0 border border-zinc-500" />
                        <span>
                          {i.code && <span className="font-mono">{i.code} </span>}
                          {i.quantity} x {i.name}
                          {i.selection?.length ? ` (Stickers: ${describeSelection(i.selection)})` : ` (Size: ${i.size})`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default function PackingListPage({ searchParams }: PageProps<"/admin/packing-list">) {
  return (
    <main>
      <Suspense fallback={<LoadingSkeleton label="Loading packing list" />}>
        <Packing searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
