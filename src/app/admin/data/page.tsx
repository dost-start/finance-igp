import type { Metadata } from "next";
import Link from "next/link";
import { LoadingSkeleton } from "@/components/admin/loading-skeleton";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { dataQuery, dataRange, parseDataFilters, type Bar, type DataFilters, type DataSummary } from "@/lib/data-tab";
import { loadDataSummary } from "@/lib/data-query";
import { formatPeso } from "@/lib/money";

export const metadata: Metadata = { title: "Data" };

const fieldClass = "mt-1 w-full min-w-0 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950";
const primaryButton = "rounded-full bg-sky-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700";
const card = "lift-card rounded-2xl border border-zinc-200/70 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

// Two small forms side by side: a month and week, or a custom date range. Both are plain GET forms, so the view
// lives in the address and can be shared or bookmarked.
function Filters({ f }: { f: DataFilters }) {
  return (
    <div className={`mt-6 grid gap-4 xl:grid-cols-2 ${card} !p-4`}>
      <form method="get" action="/admin/data" className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3">
        <div>
          <label htmlFor="d-month" className="text-sm font-medium">
            Month
          </label>
          <input id="d-month" name="month" type="month" defaultValue={f.month} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="d-week" className="text-sm font-medium">
            Week
          </label>
          <select id="d-week" name="week" defaultValue={f.from ? "" : (f.week ?? "")} className={fieldClass}>
            <option value="">Whole month</option>
            {[1, 2, 3, 4, 5].map((w) => (
              <option key={w} value={w}>
                {w === 5 ? "Week 5 (29th to month end)" : `Week ${w}`}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={primaryButton}>
          Show
        </button>
      </form>
      <form method="get" action="/admin/data" className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3">
        <div>
          <label htmlFor="d-from" className="text-sm font-medium">
            From
          </label>
          <input id="d-from" name="from" type="date" required defaultValue={f.from ?? ""} className={fieldClass} />
        </div>
        <div>
          <label htmlFor="d-to" className="text-sm font-medium">
            To
          </label>
          <input id="d-to" name="to" type="date" required defaultValue={f.to ?? ""} className={fieldClass} />
        </div>
        <button type="submit" className={primaryButton}>
          Show range
        </button>
      </form>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={card}>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

// Horizontal bars, one hue, each with its label and numbers in text so nothing depends on color. The bar length
// is the measure named in the heading.
function Bars({ title, rows, measure }: { title: string; rows: Bar[]; measure: "orders" | "pieces" }) {
  const max = Math.max(1, ...rows.map((r) => r[measure]));
  const unit = measure === "orders" ? ["order", "orders"] : ["piece", "pieces"];
  return (
    <section className={card} aria-labelledby={`h-${title}`}>
      <h2 id={`h-${title}`} className="text-lg font-extrabold tracking-tight">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">No paid orders in this period.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => {
            const n = r[measure];
            return (
              <li key={r.label} title={`${r.label}: ${n} ${n === 1 ? unit[0] : unit[1]}, ${formatPeso(r.centavos)}`}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{r.label}</span>
                  <span className="shrink-0 tabular-nums text-zinc-600 dark:text-zinc-300">
                    <span className="font-semibold text-zinc-950 dark:text-white">{n}</span> {n === 1 ? unit[0] : unit[1]} · {formatPeso(r.centavos)}
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-zinc-100 dark:bg-zinc-800" aria-hidden="true">
                  <div className="h-2 rounded-full bg-sky-700 dark:bg-sky-400" style={{ width: `${Math.max(2, (n / max) * 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// Paid orders per Manila day as a plain SVG line: one series, so no legend; a hover title on every point, and the
// same numbers in a table under "Show the numbers".
function Trend({ daily }: { daily: DataSummary["daily"] }) {
  const W = 720;
  const H = 220;
  const pad = { l: 36, r: 12, t: 12, b: 28 };
  const max = Math.max(1, ...daily.map((d) => d.orders));
  const top = max <= 4 ? max : Math.ceil(max / 4) * 4;
  const x = (i: number) => pad.l + (daily.length <= 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (daily.length - 1));
  const y = (n: number) => pad.t + (H - pad.t - pad.b) * (1 - n / top);
  const path = daily.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.orders).toFixed(1)}`).join(" ");
  const ticks = [0, top / 2, top].filter((v, i, a) => Number.isInteger(v) && a.indexOf(v) === i);
  const every = Math.max(1, Math.ceil(daily.length / 8));
  const dayLabel = (date: string) => {
    const [, m, d] = date.split("-").map(Number);
    return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${d}`;
  };
  return (
    <section className={card} aria-labelledby="h-trend">
      <h2 id="h-trend" className="text-lg font-extrabold tracking-tight">
        Paid orders per day
      </h2>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full text-zinc-400 dark:text-zinc-500" role="img" aria-label={`Paid orders per day, highest ${max}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity={0.3} strokeWidth={1} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="currentColor">
              {t}
            </text>
          </g>
        ))}
        {daily.map((d, i) =>
          i % every === 0 ? (
            <text key={d.date} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="currentColor">
              {dayLabel(d.date)}
            </text>
          ) : null,
        )}
        <path d={path} fill="none" className="stroke-sky-700 dark:stroke-sky-400" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {daily.map((d, i) => (
          <g key={d.date}>
            <circle cx={x(i)} cy={y(d.orders)} r={daily.length > 40 ? 2.5 : 4} className="fill-sky-700 stroke-white dark:fill-sky-400 dark:stroke-zinc-900" strokeWidth={2} />
            {/* A wide invisible target so hovering near a point shows its number. */}
            <rect x={x(i) - (W - pad.l - pad.r) / Math.max(1, daily.length) / 2} y={pad.t} width={(W - pad.l - pad.r) / Math.max(1, daily.length)} height={H - pad.t - pad.b} fill="transparent">
              <title>{`${dayLabel(d.date)}: ${d.orders} paid ${d.orders === 1 ? "order" : "orders"}`}</title>
            </rect>
          </g>
        ))}
      </svg>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium">Show the numbers</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead className="text-xs text-zinc-500 uppercase dark:text-zinc-400">
            <tr>
              <th scope="col" className="py-1 font-medium">
                Day
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Paid orders
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {daily.map((d) => (
              <tr key={d.date}>
                <td className="py-1">{dayLabel(d.date)}</td>
                <td className="py-1 text-right tabular-nums">{d.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

async function Data({ searchParams }: { searchParams: PageProps<"/admin/data">["searchParams"] }) {
  await requireAdmin(); // every admin can read it; nothing here changes anything
  const f = parseDataFilters(await searchParams);
  const range = dataRange(f);
  const s = await loadDataSummary(range);
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Data</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
        Paid orders only, counted on the Manila date the buyer placed them. Canceled and refunded orders are left out. Weeks run 1-7, 8-14, 15-21, 22-28 and 29 to the end of the month.
      </p>
      <Filters f={f} />
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl font-extrabold tracking-tight">{range.label}</h2>
        {range.custom && (
          <Link href={`/admin/data${dataQuery({ ...f, from: null, to: null })}`} className="text-sm underline underline-offset-4">
            Back to month view
          </Link>
        )}
      </div>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        <Stat label="Paid orders" value={String(s.orders)} />
        <Stat label="Pieces" value={String(s.pieces)} />
        <Stat label="Total paid" value={formatPeso(s.centavos)} />
      </div>
      <div className="mt-4">
        <Trend daily={s.daily} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Bars title="By product (pieces)" rows={s.byProduct} measure="pieces" />
        <div className="grid content-start gap-4">
          <Bars title="By region (orders)" rows={s.byRegion} measure="orders" />
          <Bars title="By year level (orders)" rows={s.byYearLevel} measure="orders" />
        </div>
      </div>
    </>
  );
}

export default function DataPage({ searchParams }: PageProps<"/admin/data">) {
  return (
    <main>
      <Suspense fallback={<LoadingSkeleton label="Loading the numbers" />}>
        <Data searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
