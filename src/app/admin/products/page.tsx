import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/admin/loading-skeleton";
import { getDb, schema } from "@/db";
import { requireTech } from "@/lib/admin";
import { formatPeso } from "@/lib/money";
import { MORE_SHELF, SHELVES, shelfOf } from "@/lib/shelves";
import { SINGLE_STICKERS_ON_SALE, STICKER_PACK_TYPE, STICKER_TYPE } from "@/lib/sticker-pack";

export const metadata: Metadata = { title: "Products" };

async function Products({ searchParams }: { searchParams: PageProps<"/admin/products">["searchParams"] }) {
  await requireTech();
  const sp = await searchParams;
  const saved = Array.isArray(sp.saved) ? sp.saved[0] : sp.saved;
  // Stickers are sold as sheets only: single stickers and the old pick-5 pack stay in the database but are not listed.
  const rows = (await getDb().select().from(schema.products).orderBy(asc(schema.products.sortOrder))).filter(
    (p) => p.productType !== STICKER_PACK_TYPE && (SINGLE_STICKERS_ON_SALE || p.productType !== STICKER_TYPE),
  );
  const picked = Array.isArray(sp.category) ? sp.category[0] : sp.category;

  // The same categories as the shop's shelves, so what is listed here is where it shows in the shop.
  const categories = [...SHELVES.map((s) => ({ id: s.id as string, label: s.label as string })), { id: MORE_SHELF.id as string, label: MORE_SHELF.label as string }]
    .map((c) => ({ ...c, rows: rows.filter((p) => shelfOf(p.productType).id === c.id) }))
    .filter((c) => c.rows.length > 0);
  const shown = categories.filter((c) => !picked || c.id === picked);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Products</h1>
        <Link href="/admin/products/new" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-sky-800 px-4 text-sm font-bold text-white transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 4.5v11M4.5 10h11" />
          </svg>
          Add a product
        </Link>
      </div>
      <nav aria-label="Categories" className="mt-6 w-fit max-w-full overflow-x-auto rounded-full">
        <div className="inline-flex items-center gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-800/80">
          {[{ id: "", label: "All", count: rows.length }, ...categories.map((c) => ({ id: c.id, label: c.label, count: c.rows.length }))].map((c) => {
            const active = (picked ?? "") === c.id || (!picked && c.id === "");
            return (
              <Link
                key={c.id || "all"}
                href={c.id ? `/admin/products?category=${c.id}` : "/admin/products"}
                aria-current={active ? "page" : undefined}
                className={`flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
                  active ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-700 dark:text-white" : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                {c.label}
                <span className={`min-w-5 rounded-full px-1.5 text-center text-xs font-bold tabular-nums ${active ? "bg-brand-yellow text-zinc-950" : "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"}`}>{c.count}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      {saved && (
        <p role="status" className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          Saved &ldquo;{saved}&rdquo;.
        </p>
      )}
      <div className="mt-4 overflow-x-auto lift-card rounded-2xl border border-zinc-200/70 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="bg-zinc-50 text-xs text-zinc-500 dark:text-zinc-400 uppercase dark:bg-zinc-900">
            <tr>
              {["Product", "Price", "On sale", ""].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          {shown.map((c) => (
            <tbody key={c.id} className="divide-y divide-zinc-200 dark:divide-zinc-800">
              <tr>
                <th colSpan={4} scope="colgroup" className="bg-zinc-50 px-3 py-2 text-left text-xs font-bold tracking-wide text-zinc-600 uppercase dark:bg-zinc-950 dark:text-zinc-300">
                  {c.label} <span className="font-medium text-zinc-600 dark:text-zinc-400">({c.rows.length})</span>
                </th>
              </tr>
              {c.rows.map((p) => (
                <tr key={p.id} className={p.active ? undefined : "text-zinc-500 dark:text-zinc-400"}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-3">
                      {p.images[0]?.url ? (
                        <Image src={p.images[0].url} alt={p.name} width={48} height={48} loading="lazy" unoptimized className="size-12 shrink-0 rounded-lg bg-zinc-100 object-cover dark:bg-zinc-800" />
                      ) : (
                        <span aria-hidden="true" className="size-12 shrink-0 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                      )}
                      <div className="min-w-0">
                        <p>{p.name}</p>
                        {/* Sizes live on the edit page; the list only flags a size that has sold out. */}
                        {p.sizes.some((sz) => !sz.available) && (
                          <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                            {p.sizes.filter((sz) => !sz.available).map((sz) => sz.size).join(", ")} sold out
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 tabular-nums">{formatPeso(p.priceCentavos)}</td>
                  <td className="px-3 py-2">{p.active ? "Yes" : "No, hidden"}</td>
                  <td className="px-3 py-2">
                    <Link href={`/admin/products/${p.id}`} className="font-medium underline underline-offset-4">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <main>
      <Suspense fallback={<LoadingSkeleton label="Loading products" />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
