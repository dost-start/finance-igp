import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { formatManilaShort } from "@/lib/email/templates";
import { formatPeso } from "@/lib/money";

type Order = typeof schema.orders.$inferSelect;

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
    <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
    <dd className="min-w-0 break-words text-right font-medium">{children}</dd>
  </div>
);

// What was recorded about the money: the Submission Reference, receipts that were replaced, the amount
// received and the refund.
export async function PaymentRecords({ order }: { order: Order }) {
  const replaced = await getDb()
    .select({
      id: schema.replacedReceipts.id,
      channel: schema.replacedReceipts.channel,
      reference: schema.replacedReceipts.referenceNumber,
      sentAt: schema.replacedReceipts.submittedAt,
      replacedAt: schema.replacedReceipts.createdAt,
      hasFile: schema.replacedReceipts.driveFileId,
      label: schema.paymentChannels.label,
    })
    .from(schema.replacedReceipts)
    .leftJoin(schema.paymentChannels, eq(schema.paymentChannels.key, schema.replacedReceipts.channel))
    .where(eq(schema.replacedReceipts.orderUuid, order.id))
    .orderBy(asc(schema.replacedReceipts.submittedAt));

  const refund = order.refundCentavos != null || order.refundedAt != null;
  return (
    <section aria-labelledby="payment-records-heading" className="lift-card rounded-2xl border border-zinc-200/70 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 id="payment-records-heading" className="text-lg font-extrabold tracking-tight">
        Payment records
      </h2>
      <dl className="mt-3 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
        <Row label="Submission Reference">
          <span className="font-mono">{order.submissionReference}</span>
        </Row>
        <Row label="Order total">{formatPeso(order.totalCentavos)}</Row>
        <Row label="Amount received">{order.amountReceivedCentavos == null ? "Not recorded" : order.amountReceivedCentavos === 0 ? "None" : formatPeso(order.amountReceivedCentavos)}</Row>
        {refund && (
          <>
            <Row label="Refund amount">{order.refundCentavos != null ? formatPeso(order.refundCentavos) : "Not recorded"}</Row>
            {order.refundReason && <Row label="Why the refund is lower">{order.refundReason}</Row>}
            {order.payoutReference && (
              <Row label="Payout reference">
                <span className="font-mono">{order.payoutReference}</span>
              </Row>
            )}
            {order.refundedAt && <Row label="Refund sent">{new Intl.DateTimeFormat("en-PH", { dateStyle: "long", timeZone: "Asia/Manila" }).format(order.refundedAt)}</Row>}
          </>
        )}
      </dl>
      {replaced.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-bold">Replaced receipts</h3>
          <ul className="mt-2 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {replaced.map((r) => (
              <li key={r.id} className="space-y-0.5 py-2.5">
                <p className="font-medium">
                  {r.label ?? r.channel} <span className="font-mono">{r.reference}</span>
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Sent {formatManilaShort(r.sentAt)}. Replaced {formatManilaShort(r.replacedAt)}.
                </p>
                {r.hasFile && (
                  <a href={`/api/admin/receipts/replaced/${r.id}`} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-medium text-sky-800 underline underline-offset-2 dark:text-sky-300">
                    View this receipt (opens in a new tab)
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
