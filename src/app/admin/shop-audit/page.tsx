import type { Metadata } from "next";
import Link from "next/link";
import { FilterDropdown } from "@/components/admin/filter-dropdown";
import { LoadingSkeleton } from "@/components/admin/loading-skeleton";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { formatAddress } from "@/lib/address";
import { formatPeso } from "@/lib/money";
import { OCR_FILTERS, PAGE_SIZE } from "@/lib/order-filters";
import { listPaidOrders, productOptions, type AuditRow } from "@/lib/order-list";
import { schoolDisplayName } from "@/lib/school-abbreviations";
import { yearLevelLabel } from "@/lib/year-level";
import { AUDIT_COLUMNS, REGION_OPTIONS, TRACKING, auditQuery, hasAuditFilters, parseAuditFilters, regionLabel, trackingLabel, type ShopAuditFilters } from "@/lib/shop-audit";

export const metadata: Metadata = { title: "Shop audit" };

const fieldClass =
  "mt-1.5 block h-11 w-full min-w-0 appearance-none rounded-xl border border-zinc-300 bg-white pr-9 pl-3.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950 dark:[color-scheme:dark]";

function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="pointer-events-none absolute right-3 bottom-3.5 size-4 text-zinc-500">
      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z" clipRule="evenodd" />
    </svg>
  );
}

// Search on its own, the rest behind a Filters button. One GET form, so the view lives in the address.
function Filters({ f, products }: { f: ShopAuditFilters; products: { id: string; name: string }[] }) {
  const select = (id: string, name: string, label: string, value: string | undefined, options: { value: string; label: string }[]) => (
    <div className="relative">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <select id={id} name={name} defaultValue={value ?? ""} className={fieldClass}>
        <option value="">Any {label.toLowerCase()}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Chevron />
    </div>
  );
  const on = [f.tracking, f.region, f.product, f.ocr].filter(Boolean).length + (f.duplicate ? 1 : 0);
  return (
    <form method="get" action="/admin/shop-audit" className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
      <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
        <label htmlFor="a-q" className="sr-only">
          Search
        </label>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-zinc-500" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <circle cx="8.75" cy="8.75" r="5.25" />
          <path d="m12.75 12.75 3.75 3.75" />
        </svg>
        <input
          id="a-q"
          name="q"
          type="search"
          defaultValue={f.q ?? ""}
          placeholder="Search orders"
          title="Order ID, name, email or reference"
          autoComplete="off"
          className="h-10 w-full rounded-full border border-zinc-300 bg-white pr-4 pl-10 text-sm outline-none transition duration-150 ease-out hover:border-zinc-400 focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950"
        />
      </div>
      {/* Pressing Enter in the search box sends the form. */}
      <button type="submit" className="sr-only">
        Search
      </button>
      <FilterDropdown count={on}>
        <div className="grid gap-3">
          {select("a-tracking", "tracking", "Tracking status", f.tracking, TRACKING.map((t) => ({ value: t.key, label: t.label })))}
          {select("a-region", "region", "Region", f.region, REGION_OPTIONS)}
          {select("a-product", "product", "Product", f.product, products.map((p) => ({ value: p.id, label: p.name })))}
          {select("a-ocr", "ocr", "Receipt reading", f.ocr, OCR_FILTERS.map((o) => ({ value: o.key, label: o.label })))}
          <label className="mt-1 flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="duplicate" value="1" defaultChecked={f.duplicate} className="size-4 accent-sky-800" />
            Only reused reference numbers
          </label>
        </div>
        <div className="mt-4 flex justify-end border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <button type="submit" className="inline-flex h-10 items-center rounded-full bg-sky-800 px-5 text-sm font-bold text-white hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700">
            Apply filters
          </button>
        </div>
      </FilterDropdown>
      {hasAuditFilters(f) && (
        <Link href="/admin/shop-audit" className="audit-pop inline-flex h-10 shrink-0 items-center px-1 text-sm font-medium text-zinc-600 underline underline-offset-4 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
          Clear
        </Link>
      )}
    </form>
  );
}

function Address({ r }: { r: AuditRow }) {
  const text = formatAddress(r);
  if (r.addressStreet) return <>{text}</>;
  // Orders from before the address form have only a Google Maps link.
  return text.startsWith("https://") ? (
    <a href={text} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
      Google Maps link
    </a>
  ) : (
    <>-</>
  );
}

function Table({ rows }: { rows: AuditRow[] }) {
  const cell = "px-2 py-3 align-top";
  // Words wrap at spaces; emails and references (one long word) may wrap anywhere so the table can shrink.
  const words = `${cell} break-words`;
  return (
    <div className="audit-card overflow-x-auto lift-card rounded-2xl border border-zinc-200/70 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <table className="w-full min-w-[56rem] text-left text-[13px] lg:min-w-0">
        <thead className="bg-zinc-50 text-xs text-zinc-500 uppercase dark:bg-zinc-900 dark:text-zinc-400">
          <tr>
            {SCREEN_COLUMNS.map((c) => (
              <th key={c} scope="col" className={`px-2 py-2.5 font-medium ${c === "Total" ? "text-right" : ""}`}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((r, i) => (
            <tr key={r.id} style={{ "--i": i } as React.CSSProperties} className="audit-row transition-colors duration-150 hover:bg-zinc-50 dark:hover:bg-zinc-900">
              <td className={`${cell} whitespace-nowrap font-mono`}>
                <Link href={`/admin/orders/${r.id}`} className="underline underline-offset-4">
                  {r.orderId}
                </Link>
              </td>
              <td className={`${cell} min-w-[10rem]`}>
                <span className="block break-words font-medium">{r.buyer}</span>
                <span className="block text-zinc-600 [overflow-wrap:anywhere] dark:text-zinc-400">{breakAfterAt(r.email)}</span>
              </td>
              <td className={words}>{regionLabel(r.addressRegion, r.regionCode)}</td>
              <td className={words}>{schoolDisplayName(r.university)}</td>
              <td className={`${cell} whitespace-nowrap`}>{yearLevelLabel(r.yearLevel) || "—"}</td>
              <td className={`${words} min-w-[8rem]`}>
                <Address r={r} />
              </td>
              <td className={`${words} min-w-[8rem]`}>{r.items ?? ""}</td>
              <td className={`${cell} whitespace-nowrap text-right tabular-nums`}>{formatPeso(r.total)}</td>
              <td className={`${cell} font-mono [overflow-wrap:anywhere]`}>{r.reference ?? ""}</td>
              <td className={words}>{trackingLabel(r.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pager({ f, total }: { f: ShopAuditFilters; total: number }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1 && f.page === 1) return null;
  const link = (p: number) => `/admin/shop-audit${auditQuery(f, { page: p })}`;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-4 text-sm">
      {f.page > 1 ? <Link href={link(Math.min(f.page - 1, pages))} className="underline underline-offset-4">Previous</Link> : <span className="text-zinc-400">Previous</span>}
      <span className="text-zinc-500 dark:text-zinc-400">
        Page {f.page} of {pages}
      </span>
      {f.page < pages ? <Link href={link(f.page + 1)} className="underline underline-offset-4">Next</Link> : <span className="text-zinc-400">Next</span>}
    </nav>
  );
}

async function ShopAudit({ searchParams }: { searchParams: PageProps<"/admin/shop-audit">["searchParams"] }) {
  await requireAdmin(); // every admin and staff member can read it; nothing here can be changed
  const f = parseAuditFilters(await searchParams);
  const [{ rows, total }, products] = await Promise.all([listPaidOrders(f), productOptions()]);
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight">Shop audit</h1>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold tracking-tight">
          {hasAuditFilters(f) ? "Matching paid orders" : "Paid orders"} ({total})
        </h2>
        <div className="relative flex w-full items-center gap-2 sm:w-auto">
          <Filters f={f} products={products} />
          <a
            href={`/api/admin/shop-audit/export${auditQuery(f, { page: 1 })}`}
            aria-label="Export CSV"
            title="Download these orders as a CSV file"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 text-sm font-semibold hover:border-zinc-400 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 sm:px-4 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 3.5v9m0 0-3.5-3.5M10 12.5l3.5-3.5M4 14.5v2h12v-2" />
            </svg>
            <span className="hidden sm:inline">Export CSV</span>
          </a>
        </div>
      </div>
      <div className="mt-3">{rows.length > 0 ? <Table rows={rows} /> : <p className="rounded-2xl border-2 border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">{total > 0 ? "This page is past the last one." : "No paid orders match."}</p>}</div>
      <Pager f={f} total={total} />
    </>
  );
}

export default function ShopAuditPage({ searchParams }: PageProps<"/admin/shop-audit">) {
  return (
    <main>
      <Suspense fallback={<LoadingSkeleton label="Loading paid orders" />}>
        <ShopAudit searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// On screen the email sits under the buyer's name, so the table fits beside the sidebar without scrolling
// sideways. The CSV keeps every column of AUDIT_COLUMNS, in the agreed order.
const SCREEN_COLUMNS = AUDIT_COLUMNS.filter((c) => c !== "Email").map((c) => (c === "Buyer" ? "Buyer and email" : c));

// Lets a long email wrap right after the @ (name on one line, domain on the next) before it ever breaks
// inside a word.
function breakAfterAt(email: string) {
  const at = email.indexOf("@");
  if (at < 0) return email;
  return (
    <>
      {email.slice(0, at + 1)}
      <wbr />
      {email.slice(at + 1)}
    </>
  );
}
