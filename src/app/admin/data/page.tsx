import type { Metadata } from "next";
import Link from "next/link";
import { DataFiltersPanel } from "@/components/admin/data-filters";
import { LoadingSkeleton } from "@/components/admin/loading-skeleton";
import { Suspense, type CSSProperties } from "react";
import { requireAdmin } from "@/lib/admin";
import { dataQuery, dataRange, manilaDate, parseDataFilters, shiftPeriod, type Bar, type DataFilters, type DataSummary } from "@/lib/data-tab";
import { loadDataSummary } from "@/lib/data-query";
import { formatPeso } from "@/lib/money";

export const metadata: Metadata = { title: "Data" };

const card = "lift-card rounded-2xl border border-zinc-200/70 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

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
                  <div className="data-bar-x h-2 rounded-full bg-sky-700 dark:bg-sky-400" style={{ width: `${Math.max(2, (n / max) * 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// The period toolbar: the dates on show between the previous and next arrows, then the filter. The arrows step a
// week (a month, in the whole-month view); they are plain links, so each step lands in the address. A custom range
// has no neighbour, so it shows the dates and the filter only.
const toolButton =
  "flex size-9 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50";

function StepLink({ f, dir }: { f: DataFilters; dir: -1 | 1 }) {
  const to = shiftPeriod(f, dir);
  if (!to) return null;
  const label = `${dir < 0 ? "Previous" : "Next"} ${f.week ? "week" : "month"}`;
  return (
    <Link href={`/admin/data${dataQuery(to)}`} aria-label={label} title={label} className={toolButton}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={dir < 0 ? "M12 5l-5 5 5 5" : "M8 5l5 5-5 5"} />
      </svg>
    </Link>
  );
}

function PeriodBar({ f, label }: { f: DataFilters; label: string }) {
  return (
    <div className="lift-card flex max-w-full items-center rounded-xl border border-zinc-200/70 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
      <StepLink f={f} dir={-1} />
      <h2 className="min-w-0 truncate px-3 text-center text-sm font-bold tabular-nums sm:min-w-44">{label}</h2>
      <StepLink f={f} dir={1} />
      <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-zinc-200 dark:bg-zinc-700" />
      <DataFiltersPanel f={f} />
    </div>
  );
}

// Paid orders per Manila day as bars: counts are whole numbers, so a bar per day reads truer than a line between
// them. Hovering a bar shows its count; days after today are not counted yet, so they show as a
// dashed outline instead of a zero, and today is marked. The same numbers sit in a table under "Show the numbers".
function Trend({ daily, today }: { daily: DataSummary["daily"]; today: string }) {
  const max = Math.max(1, ...daily.filter((d) => d.date <= today).map((d) => d.orders));
  const every = Math.max(1, Math.ceil(daily.length / 8));
  const dayLabel = (date: string) => {
    const [, m, d] = date.split("-").map(Number);
    return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${d}`;
  };
  const hasFuture = daily.some((d) => d.date > today);
  return (
    <section className={card} aria-labelledby="h-trend">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="h-trend" className="text-lg font-extrabold tracking-tight">
          Paid orders per day
        </h2>
        {hasFuture && <p className="text-xs text-zinc-500 dark:text-zinc-400">Dashed days haven&apos;t happened yet.</p>}
      </div>
      <div className="relative mt-4 h-44" role="img" aria-label={`Paid orders per day, highest ${max}. The numbers are in the table below.`}>
        {/* Top line with the highest count, and the baseline. */}
        <div aria-hidden="true" className="absolute inset-x-0 top-5 border-t border-dashed border-zinc-200 dark:border-zinc-800">
          <span className="absolute -top-2.5 left-0 bg-white pr-1 text-[11px] text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">{max}</span>
        </div>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 border-t border-zinc-300 dark:border-zinc-700" />
        <div className={`absolute inset-x-0 top-5 bottom-0 flex items-end ${daily.length > 40 ? "gap-px" : "gap-1.5 sm:gap-3"}`}>
          {daily.map((d, i) => {
            const future = d.date > today;
            const tip = future ? `${dayLabel(d.date)}: not yet` : `${dayLabel(d.date)}: ${d.orders} paid ${d.orders === 1 ? "order" : "orders"}`;
            return (
              <div key={d.date} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                {/* Hover a day to see its count, in a small label above the bar. */}
                <div
                  className="relative w-full max-w-12"
                  style={{ height: future ? "0.5rem" : d.orders ? `${(d.orders / max) * 100}%` : "2px" }}
                >
                  <span className="data-tip pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-semibold text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900">
                    {tip}
                  </span>
                  {future ? (
                    <div style={{ "--i": i } as CSSProperties} className="data-bar h-full w-full rounded-t-md border border-b-0 border-dashed border-zinc-300 dark:border-zinc-700" />
                  ) : (
                    <div
                      style={{ "--i": i } as CSSProperties}
                      className={`data-bar h-full w-full rounded-t-md transition-colors ${d.orders ? "bg-sky-700 group-hover:bg-sky-800 dark:bg-sky-400 dark:group-hover:bg-sky-300" : "bg-zinc-200 group-hover:bg-zinc-300 dark:bg-zinc-800 dark:group-hover:bg-zinc-700"}`}
                    />
                  )}
                </div>
                {/* A full-height hover area, so short and empty days are easy to point at. */}
                <div aria-hidden="true" className="absolute inset-0" />
              </div>
            );
          })}
        </div>
      </div>
      <div aria-hidden="true" className={`mt-2 flex ${daily.length > 40 ? "gap-px" : "gap-1.5 sm:gap-3"}`}>
        {daily.map((d, i) => {
          const isToday = d.date === today;
          const show = isToday || i % every === 0;
          return (
            <div key={d.date} className="flex min-w-0 flex-1 justify-center text-[11px] leading-tight sm:text-xs">
              {show && (
                <span className={`block whitespace-nowrap ${isToday ? "font-bold text-sky-800 dark:text-sky-300" : d.date > today ? "text-zinc-300 dark:text-zinc-600" : "text-zinc-500 dark:text-zinc-400"}`}>
                  {isToday && daily.length <= 16 ? "Today" : dayLabel(d.date)}
                </span>
              )}
            </div>
          );
        })}
      </div>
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
                <td className="py-1">
                  {dayLabel(d.date)}
                  {d.date === today && " (today)"}
                </td>
                <td className="py-1 text-right tabular-nums">{d.date > today ? "Not yet" : d.orders}</td>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Data</h1>
        <div className="flex flex-wrap items-center gap-3">
          {range.custom && (
            <Link href={`/admin/data${dataQuery({ ...f, from: null, to: null })}`} className="text-sm underline underline-offset-4">
              Back to month view
            </Link>
          )}
          <PeriodBar f={f} label={range.label} />
        </div>
      </div>
      <div key={range.label} className="data-enter">
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Stat label="Paid orders" value={String(s.orders)} />
          <Stat label="Pieces" value={String(s.pieces)} />
          <Stat label="Total paid" value={formatPeso(s.centavos)} />
        </div>
        <div className="mt-4">
          <Trend daily={s.daily} today={manilaDate(new Date())} />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Bars title="By product (pieces)" rows={s.byProduct} measure="pieces" />
          <div className="grid content-start gap-4">
            <Bars title="By region (orders)" rows={s.byRegion} measure="orders" />
            <Bars title="By year level (orders)" rows={s.byYearLevel} measure="orders" />
          </div>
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
