"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MAX_QTY, lineId, lineKey, type CartItem } from "@/lib/cart";
import { useCart } from "@/lib/cart-store";
import { formatPeso } from "@/lib/money";
import { SINGLE_STICKER_NOTICE, singleStickerLines } from "@/lib/sticker-pack";

// Cart lines keep no product type, so cut-out art (stickers, sticker packs, pins) is recognised by its photo's file
// name; it sits inside the frame instead of being cropped.
const isCutoutImage = (image: string | null | undefined) => /\/(sticker|pin|sheet)-/.test(image ?? "");

// "Your cart" title with the item count and a way back to the shop.
function Heading({ count }: { count?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
        Your cart
        {count ? (
          <span className="rounded-full bg-brand-yellow px-2.5 py-0.5 text-sm font-bold tabular-nums text-zinc-950">
            {count} {count === 1 ? "item" : "items"}
          </span>
        ) : null}
      </h1>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/70 px-3.5 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:border-brand-yellow hover:bg-brand-yellow hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-300"
      >
        <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12.5 4.5 7 10l5.5 5.5" />
        </svg>
        Continue shopping
      </Link>
    </div>
  );
}

const UNDO_MS = 6000;

// Wraps the cart so a removed line can be brought back for a few seconds. The notice sits outside the cart's
// branches (empty, loading, full), so removing the last item keeps it, and its live region stays mounted.
export function CartView() {
  const cart = useCart();
  const [removed, setRemoved] = useState<{ item: CartItem; index: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function onRemove(item: CartItem, index: number) {
    cart.remove(lineKey(item));
    setRemoved({ item, index });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setRemoved(null), UNDO_MS);
  }
  function undo() {
    if (!removed) return;
    cart.restore(removed.item, removed.index);
    window.clearTimeout(timer.current);
    setRemoved(null);
  }

  return (
    <>
      <CartContent cart={cart} onRemove={onRemove} />
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-20 z-40 flex justify-center sm:bottom-6">
        {removed && (
          <p className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-zinc-950 py-2 pl-5 pr-2 text-sm font-medium text-white shadow-2xl ring-1 ring-white/20 dark:bg-zinc-100 dark:ring-zinc-950/20 dark:text-zinc-950">
            <span className="min-w-0 truncate">Removed {removed.item.name}.</span>
            <button type="button" onClick={undo} className="shrink-0 rounded-full bg-brand-yellow px-4 py-1.5 font-bold text-zinc-950 hover:bg-brand-yellow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Undo
            </button>
          </p>
        )}
      </div>
    </>
  );
}

function CartContent({ cart, onRemove }: { cart: ReturnType<typeof useCart>; onRemove: (item: CartItem, index: number) => void }) {
  const { ready, items, count, total, setQty } = cart;

  if (!ready) {
    return (
      <>
        <Heading />
        <div role="status" aria-busy="true" className="mt-8 h-48 animate-pulse rounded-3xl bg-zinc-100 dark:bg-zinc-900">
          <span className="sr-only">Loading your cart</span>
        </div>
      </>
    );
  }

  if (items.length === 0) {
    return (
      <>
        <Heading />
        {/* Blue Nova is the brand book's mascot for informational screens. */}
        <section className="lift-panel relative isolate mt-8 overflow-hidden rounded-3xl bg-brand-blue px-6 py-10 text-zinc-950 sm:px-10">
          <div aria-hidden="true" className="absolute -right-10 -top-10 -z-10 size-40 rounded-bl-full bg-brand-yellow sm:size-56" />
          <div aria-hidden="true" className="shop-dots absolute inset-0 -z-10" />
          <div className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
            <div>
              <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">Your cart is empty.</p>
              <p className="mt-2 max-w-sm font-medium text-zinc-950/80">Pick something from the shop and it will show up here.</p>
              <Link
                href="/"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
              >
                Browse the shop
                <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 10h12m0 0-5-5m5 5-5 5" />
                </svg>
              </Link>
            </div>
            <Image src="/brand/nova-blue.webp" alt="" width={900} height={876} unoptimized className="shop-float mx-auto h-auto w-32 drop-shadow-xl sm:w-44" />
          </div>
        </section>
      </>
    );
  }

  const retired = singleStickerLines(items);

  return (
    <>
      <Heading count={count} />
      {retired.length > 0 && (
        <p role="alert" className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          {SINGLE_STICKER_NOTICE} ({retired.map((i) => i.name).join(", ")})
        </p>
      )}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
        <ul className="space-y-3">
          {items.map((i, index) => {
            const key = lineKey(i);
            const what = i.selection?.length ? `${i.name} (${i.selection.join(", ")})` : `${i.name}, size ${i.size}`;
            return (
              <li key={lineId(i)} className="flex gap-4 rounded-2xl border border-zinc-200/70 bg-white p-3 shadow-[0_10px_30px_-12px_rgb(18_18_18/0.18)] transition-shadow hover:shadow-[0_16px_40px_-14px_rgb(18_18_18/0.28)] sm:gap-5 sm:p-4 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_10px_30px_-12px_rgb(0_0_0/0.6)]">
                <Link href={`/products/${i.slug}`} className="shrink-0" aria-hidden="true" tabIndex={-1}>
                  <Image src={i.image ?? "/products/jacket.svg"} alt="" width={128} height={128} unoptimized className={`size-24 rounded-xl bg-product-backdrop sm:size-28 ${isCutoutImage(i.image) ? "object-contain p-2.5" : "object-cover"}`} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/products/${i.slug}`} className="group font-semibold">
                        <span className="shop-name">{i.name}</span>
                      </Link>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
                        {!i.selection?.length && <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">Size: {i.size}</span>}
                        <span>{formatPeso(i.unitPriceCentavos)} each</span>
                      </p>
                      {i.selection?.length ? (
                        <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                          <span className="font-semibold">Stickers:</span> {i.selection.join(", ")}
                        </p>
                      ) : null}
                    </div>
                    <p className="shrink-0 text-lg font-bold tabular-nums">{formatPeso(i.unitPriceCentavos * i.quantity)}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-4 pt-3">
                    <div className="inline-flex h-10 items-center rounded-full border border-zinc-300 dark:border-zinc-700">
                      <button
                        type="button"
                        onClick={() => setQty(key, i.quantity - 1)}
                        disabled={i.quantity <= 1}
                        className="grid size-10 place-items-center rounded-full text-lg leading-none hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
                        aria-label={`Decrease quantity of ${what}`}
                      >
                        <span aria-hidden="true">−</span>
                      </button>
                      <span className="w-7 text-center text-sm font-semibold tabular-nums" aria-live="polite">
                        {i.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty(key, i.quantity + 1)}
                        disabled={i.quantity >= MAX_QTY}
                        className="grid size-10 place-items-center rounded-full text-lg leading-none hover:bg-zinc-100 disabled:opacity-40 dark:hover:bg-zinc-800"
                        aria-label={`Increase quantity of ${what}`}
                      >
                        <span aria-hidden="true">+</span>
                      </button>
                    </div>
                    {i.quantity >= MAX_QTY && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Max {MAX_QTY} per item</p>}
                    <button
                      type="button"
                      onClick={() => onRemove(i, index)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-medium text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-zinc-400 dark:hover:bg-red-950 dark:hover:text-red-300"
                    >
                      <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 6h12M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6" />
                      </svg>
                      {/* Icon only on phones, where the word does not fit beside the stepper. */}
                      <span className="max-sm:sr-only">Remove</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* The summary: a light card in light mode, the brand's dark ground in dark mode, with the yellow call to action. */}
        <aside className="lift-card relative isolate overflow-hidden rounded-3xl border border-zinc-200/70 bg-white p-6 text-zinc-900 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100">
          <div aria-hidden="true" className="absolute -right-8 -top-8 -z-10 size-24 rounded-bl-full bg-brand-blue" />
          <h2 className="text-lg font-bold">Order summary</h2>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-500 dark:text-zinc-400">
                {count} {count === 1 ? "item" : "items"}
              </dt>
              <dd className="tabular-nums">{formatPeso(total)}</dd>
            </div>
          </dl>
          <p className="mt-5 flex items-baseline justify-between border-t border-zinc-200 dark:border-white/10 pt-5">
            <span className="font-semibold">Total</span>
            <span className="text-3xl font-extrabold tabular-nums">{formatPeso(total)}</span>
          </p>
          {retired.length > 0 ? (
            <p className="mt-6 rounded-2xl bg-zinc-100 px-4 py-3 text-center text-sm font-semibold text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">Remove the single stickers to check out.</p>
          ) : (
          <Link
            href="/checkout"
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 py-3.5 text-center text-base font-bold text-zinc-950 transition hover:-translate-y-0.5 hover:bg-brand-yellow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
          >
            Checkout
            <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 10h12m0 0-5-5m5 5-5 5" />
            </svg>
          </Link>
          )}
        </aside>
      </div>
    </>
  );
}
