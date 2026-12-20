"use client";

import { useRef, useState } from "react";
import { MAX_QTY, clampQuantity } from "@/lib/cart";
import { useCart } from "@/lib/cart-store";
import { CartToast, toastFor, type CartToastData } from "./cart-toast";
import { SizeGuideButton } from "./size-guide-button";
import type { SizeGuide } from "@/lib/size-guide";
import type { ProductSize } from "@/db/schema";

type Props = {
  product: { id: string; slug: string; name: string; priceCentavos: number; image: string; sizes: ProductSize[] };
  guide?: SizeGuide | null;
};

// Size comes first, then quantity, then the button. Sold-out sizes stay visible but cannot be picked.
export function AddToCart({ product, guide }: Props) {
  const { add } = useCart();
  const firstAvailable = product.sizes.find((s) => s.available)?.size ?? null;
  const [size, setSize] = useState<string | null>(product.sizes.length === 1 ? firstAvailable : null);
  const [qty, setQty] = useState(1);
  const [toast, setToast] = useState<CartToastData | null>(null);
  const [busy, setBusy] = useState(false);
  const toastId = useRef(0);
  const [error, setError] = useState("");
  const [qtyNote, setQtyNote] = useState(false);
  const sizeRef = useRef<HTMLFieldSetElement>(null);
  const single = product.sizes.length === 1;

  function onAdd() {
    if (busy) return;
    if (!size) {
      setError("Choose a size first.");
      // The sticky header would sit on top of the buttons, so bring them into view below it (scroll-mt on the fieldset).
      sizeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    setError("");
    const { outcome, addedQuantity } = add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      size,
      quantity: qty,
      unitPriceCentavos: product.priceCentavos,
      image: product.image,
    });
    const detail = single ? `Qty ${addedQuantity || qty}` : `Size ${size} · Qty ${addedQuantity || qty}`;
    setToast({ id: ++toastId.current, ...toastFor(outcome, addedQuantity, { name: product.name, detail, image: product.image, max: MAX_QTY }) });
    // A short pause stops a double tap from adding twice by accident.
    setBusy(true);
    window.setTimeout(() => setBusy(false), 600);
  }

  return (
    <div className="space-y-6">
      {!single && (
        <div className="relative">
        {/* Beside the Size label, but outside the fieldset so the button is not part of the radio group. */}
        {guide && (
          <div className="absolute right-0 top-0 -mt-2">
            <SizeGuideButton guide={guide} />
          </div>
        )}
        <fieldset ref={sizeRef} className="scroll-mt-28">
          <legend className="text-sm font-semibold">Size</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.sizes.map((s) => {
              const selected = size === s.size;
              return (
                <label
                  key={s.size}
                  className={[
                    "relative grid scroll-mt-28 h-11 min-w-12 cursor-pointer place-items-center rounded-full border px-4 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sky-700",
                    s.available
                      ? selected
                        ? "border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950"
                        : "border-zinc-300 hover:border-zinc-950 dark:border-zinc-700 dark:hover:border-zinc-300"
                      : "cursor-not-allowed border-zinc-200 text-zinc-400 line-through dark:border-zinc-800 dark:text-zinc-600",
                  ].join(" ")}
                >
                  <input
                    type="radio"
                    name="size"
                    value={s.size}
                    disabled={!s.available}
                    checked={selected}
                    onChange={() => {
                      setSize(s.size);
                      setError("");
                    }}
                    className="sr-only scroll-mt-28"
                  />
                  {s.size}
                  {!s.available && <span className="sr-only"> (sold out)</span>}
                </label>
              );
            })}
          </div>
          {product.sizes.some((s) => !s.available) && <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">Crossed-out sizes are sold out.</p>}
        </fieldset>
        </div>
      )}

      <div>
        <label htmlFor="qty" className="block text-sm font-semibold">
          Quantity
        </label>
        <div className="mt-3 inline-flex h-11 items-center rounded-full border border-zinc-300 dark:border-zinc-700">
          <button type="button" onClick={() => {
              setQty((q) => Math.max(1, q - 1));
              setQtyNote(false);
            }} className="grid size-11 place-items-center rounded-full text-lg leading-none hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Decrease quantity">
            <span aria-hidden="true">−</span>
          </button>
          <input
            id="qty"
            inputMode="numeric"
            value={qty}
            onChange={(e) => {
              const { value, over } = clampQuantity(e.target.value);
              setQty(value);
              setQtyNote(over);
            }}
            className="w-10 bg-transparent text-center text-sm font-semibold tabular-nums outline-none"
          />
          <button type="button" onClick={() => {
              setQty((q) => Math.min(MAX_QTY, q + 1));
              setQtyNote(false);
            }} className="grid size-11 place-items-center rounded-full text-lg leading-none hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Increase quantity">
            <span aria-hidden="true">+</span>
          </button>
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-amber-700 dark:text-amber-400">
          {qtyNote ? `Max ${MAX_QTY} per item.` : null}
        </p>
      </div>

      <div>
        <button
          type="button"
          onClick={onAdd}
          disabled={!firstAvailable}
          aria-disabled={busy || undefined}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-6 text-base font-semibold text-white transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-zinc-950/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:shadow-none dark:bg-brand-yellow dark:text-zinc-950 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400"
        >
          {firstAvailable && (
            <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 6h12l-1.5 7.5h-9zM5 6 4.3 3H2.5M8 17a1 1 0 1 0 0-.01M14.5 17a1 1 0 1 0 0-.01" />
            </svg>
          )}
          {firstAvailable ? "Add to cart" : "Sold out"}
        </button>
        <p role="alert" className="mt-2 min-h-5 text-sm">
          {error ? <span className="text-red-700 dark:text-red-400">{error}</span> : null}
        </p>
      </div>
      <CartToast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
