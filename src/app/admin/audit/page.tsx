import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/admin/loading-skeleton";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { AUDIT_ACTIONS, AUDIT_LABEL, auditChanges, auditLabel, describeAudit, isAuditAction } from "@/lib/audit";
import { formatManilaTime, groupByDay } from "@/lib/admin-dates";

export const metadata: Metadata = { title: "Audit log" };

const PER_PAGE = 100;

async function Audit({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  await requireAdmin(); // every finance and tech member can read it
  const sp = await searchParams;
  const rawAction = Array.isArray(sp.action) ? sp.action[0] : sp.action;
  const action = rawAction && isAuditAction(rawAction) ? rawAction : undefined;
  const page = Math.min(500, Math.max(1, Number.parseInt((Array.isArray(sp.page) ? sp.page[0] : sp.page) ?? "1", 10) || 1));

  const rows = await getDb()
    .select({
      id: schema.auditLogs.id,
      action: schema.auditLogs.action,
      before: schema.auditLogs.before,
      after: schema.auditLogs.after,
      at: schema.auditLogs.createdAt,
      who: schema.adminAccounts.name,
      email: schema.adminAccounts.email,
      orderUuid: schema.auditLogs.orderUuid,
      orderId: schema.orders.orderId,
      matches: sql<number>`count(*) over ()::int`,
    })
    .from(schema.auditLogs)
    .innerJoin(schema.adminAccounts, eq(schema.adminAccounts.id, schema.auditLogs.adminId))
    .leftJoin(schema.orders, eq(schema.orders.id, schema.auditLogs.orderUuid))
    .where(action ? eq(schema.auditLogs.action, action) : undefined)
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(PER_PAGE)
    .offset((page - 1) * PER_PAGE);

  const total = rows[0]?.matches ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const link = (p: number) => `/admin/audit?${new URLSearchParams({ ...(action ? { action } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString()}`;

  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Audit log</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">Who changed what, and when. Every confirmation, rejection, status change, correction, export, product edit and store lock is recorded here. It cannot be edited.</p>

      <form method="get" action="/admin/audit" className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="audit-action" className="text-sm font-medium">
            Show
          </label>
          <select id="audit-action" name="action" defaultValue={action ?? ""} className="mt-1 block rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950">
            <option value="">Everything</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {AUDIT_LABEL[a]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="rounded-full bg-sky-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-900">
          Apply
        </button>
        {action && (
          <Link href="/admin/audit" className="text-sm underline underline-offset-4">
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">{action ? "Nothing recorded for this yet." : "Nothing has been recorded yet."}</p>
      ) : (
        <div className="mt-4 overflow-x-auto lift-card rounded-2xl border border-zinc-200/70 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="bg-zinc-50 text-xs text-zinc-500 dark:text-zinc-400 uppercase dark:bg-zinc-900">
              <tr>
                {["Time", "Who", "What", "Details", "Order"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            {groupByDay(rows, (r) => r.at).map((group) => (
              <tbody key={group.key} className="divide-y divide-zinc-200 dark:divide-zinc-800">
                <tr>
                  <th colSpan={5} scope="colgroup" className="bg-zinc-50 px-3 py-2 text-left text-xs font-bold tracking-wide text-zinc-600 uppercase dark:bg-zinc-950 dark:text-zinc-300">
                    {group.label}
                  </th>
                </tr>
                {group.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums">{formatManilaTime(r.at)}</td>
                    <td className="px-3 py-2">
                      <span className="font-medium">{r.who}</span>
                      <span className="block text-xs break-all text-zinc-500 dark:text-zinc-400">{r.email}</span>
                    </td>
                    <td className="px-3 py-2">{auditLabel(r.action)}</td>
                    <td className="px-3 py-2 text-zinc-600 dark:text-zinc-400">
                      {describeAudit(r.action, r.before as Record<string, unknown> | null, r.after as Record<string, unknown> | null)}
                      <ul className="mt-1 space-y-0.5">
                        {auditChanges(r.action, r.before as Record<string, unknown> | null, r.after as Record<string, unknown> | null).map((c) => (
                          <li key={c.label} className="break-words text-xs">
                            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{c.label}:</span> {c.from} <span aria-label="changed to">→</span> {c.to}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {r.orderUuid && r.orderId ? (
                        <Link href={`/admin/orders/${r.orderUuid}`} className="underline underline-offset-4">
                          {r.orderId}
                        </Link>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-4 text-sm">
          {page > 1 ? (
            <Link href={link(page - 1)} className="underline underline-offset-4">
              Newer
            </Link>
          ) : (
            <span className="text-zinc-400">Newer</span>
          )}
          <span className="text-zinc-500 dark:text-zinc-400">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={link(page + 1)} className="underline underline-offset-4">
              Older
            </Link>
          ) : (
            <span className="text-zinc-400">Older</span>
          )}
        </nav>
      )}
    </>
  );
}

export default function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <main>
      <Suspense fallback={<LoadingSkeleton label="Loading the audit log" />}>
        <Audit searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
