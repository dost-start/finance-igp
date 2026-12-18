import type { Metadata } from "next";
import { asc, desc, eq, ne } from "drizzle-orm";
import { LoadingSkeleton } from "@/components/admin/loading-skeleton";
import { retryEmails } from "@/app/admin/actions";
import Link from "next/link";
import { Suspense } from "react";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { emailBudget } from "@/lib/email/budget";
import { isNearLimit } from "@/lib/email/limit";
import { isProblem, resultLabel, templateLabel } from "@/lib/email/log";
import { outboxStateLabel } from "@/lib/email/outbox-policy";
import { formatManilaTime, groupByDay } from "@/lib/admin-dates";

export const metadata: Metadata = { title: "Email log" };

const SHOWN = 200;

async function Log({ searchParams }: { searchParams: PageProps<"/admin/emails">["searchParams"] }) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const only = one(sp.show) === "problems";
  const retried = one(sp.retried);
  const left = one(sp.left);
  const limitHit = one(sp.notice) === "email_limit";
  const db = getDb();

  const [rows, budget, waiting] = await Promise.all([
    db
      .select({
        id: schema.emailLogs.id,
        template: schema.emailLogs.template,
        recipient: schema.emailLogs.recipient,
        result: schema.emailLogs.result,
        sentAt: schema.emailLogs.sentAt,
        orderUuid: schema.emailLogs.orderUuid,
        orderId: schema.orders.orderId,
      })
      .from(schema.emailLogs)
      .leftJoin(schema.orders, eq(schema.orders.id, schema.emailLogs.orderUuid))
      .where(only ? ne(schema.emailLogs.result, "sent") : undefined)
      .orderBy(desc(schema.emailLogs.sentAt))
      .limit(SHOWN),
    emailBudget(),
    db
      .select({ id: schema.emailOutbox.id, template: schema.emailOutbox.template, state: schema.emailOutbox.state, attempts: schema.emailOutbox.attempts, lastResult: schema.emailOutbox.lastResult, orderUuid: schema.emailOutbox.orderUuid, orderId: schema.orders.orderId })
      .from(schema.emailOutbox)
      .innerJoin(schema.orders, eq(schema.orders.id, schema.emailOutbox.orderUuid))
      .where(ne(schema.emailOutbox.state, "sent"))
      .orderBy(asc(schema.emailOutbox.createdAt))
      .limit(100),
  ]);

  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Email log</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Every email the system tried to send, including the ones that did not go out. {budget.used} of {budget.limit} sent in the last 24 hours.
      </p>
      {isNearLimit(budget) && (
        <p role="alert" className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          The daily email limit is nearly used up ({budget.remaining} left). Status changes that need an email are refused until it frees up.
        </p>
      )}
      {retried !== undefined && (
        <p role="status" className="mt-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          {retried} sent. {left && left !== "0" ? `${left} still did not go out and will be tried again.` : ""}
        </p>
      )}
      {limitHit && (
        <p role="alert" className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          Not enough of today&apos;s email limit is left to try these again. They will be tried again automatically.
        </p>
      )}

      {waiting.length > 0 && (
        <section aria-labelledby="waiting-heading" className="mt-6 rounded-2xl border border-amber-300 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/30">
          <h2 id="waiting-heading" className="text-base font-extrabold">
            {waiting.length} {waiting.length === 1 ? "email has" : "emails have"} not gone out yet
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">They are tried again automatically once a day. Trying again does not change any order.</p>
          <ul className="mt-3 space-y-1 text-sm">
            {waiting.map((w) => (
              <li key={w.id}>
                <Link href={`/admin/orders/${w.orderUuid}`} className="font-mono underline underline-offset-4">
                  {w.orderId}
                </Link>{" "}
                · {templateLabel(w.template)} · {outboxStateLabel(w.state, w.attempts)}
                {w.lastResult ? ` · ${resultLabel(w.lastResult)}` : ""}
              </li>
            ))}
          </ul>
          <form action={retryEmails} className="mt-3">
            {waiting.map((w) => (
              <input key={w.id} type="hidden" name="ids" value={w.id} />
            ))}
            <button type="submit" className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900">
              Try again now
            </button>
          </form>
        </section>
      )}

      <p className="mt-4 text-sm">
        <Link href="/admin/emails" className={only ? "underline underline-offset-4" : "font-semibold"}>
          All emails
        </Link>
        {" · "}
        <Link href="/admin/emails?show=problems" className={only ? "font-semibold" : "underline underline-offset-4"}>
          Not delivered only
        </Link>
      </p>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">{only ? "Every email was sent." : "No emails yet."}</p>
      ) : (
        <div className="mt-4 overflow-x-auto lift-card rounded-2xl border border-zinc-200/70 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-500 dark:text-zinc-400 uppercase dark:bg-zinc-900">
              <tr>
                {["Time", "Email", "Order", "To", "Result"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            {groupByDay(rows, (r) => r.sentAt).map((group) => (
              <tbody key={group.key} className="divide-y divide-zinc-200 dark:divide-zinc-800">
                <tr>
                  <th colSpan={5} scope="colgroup" className="bg-zinc-50 px-3 py-2 text-left text-xs font-bold tracking-wide text-zinc-600 uppercase dark:bg-zinc-950 dark:text-zinc-300">
                    {group.label}
                  </th>
                </tr>
                {group.rows.map((r) => {
                  const problem = isProblem(r.result);
                  return (
                    <tr key={r.id} className={problem ? "bg-amber-50/70 dark:bg-amber-950/30" : undefined}>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">{formatManilaTime(r.sentAt)}</td>
                      <td className="px-3 py-2">{templateLabel(r.template)}</td>
                      <td className="px-3 py-2 font-mono">
                        {r.orderUuid && r.orderId ? (
                          <Link href={`/admin/orders/${r.orderUuid}`} className="underline underline-offset-4">
                            {r.orderId}
                          </Link>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-3 py-2 break-all">{r.recipient}</td>
                      <td className={`px-3 py-2 ${problem ? "font-semibold text-red-800 dark:text-red-300" : ""}`}>
                        {problem && <span aria-hidden="true">⚠ </span>}
                        {resultLabel(r.result)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
      )}
      {rows.length >= SHOWN && <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">Showing the latest {SHOWN}.</p>}
    </>
  );
}

export default function EmailLogPage({ searchParams }: PageProps<"/admin/emails">) {
  return (
    <main>
      <Suspense fallback={<LoadingSkeleton label="Loading the email log" />}>
        <Log searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
