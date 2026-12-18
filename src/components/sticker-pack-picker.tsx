"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { MAX_QTY } from "@/lib/cart";
import { useCart } from "@/lib/cart-store";
import { describeSelection, maxPerDesign, normalizeSelection, selectionProblem, STICKER_PACK_SIZE } from "@/lib/sticker-pack";
import { CartToast, toastFor, type CartToastData } from "./cart-toast";

export type StickerDesign = { code: string; name: string; image: string };

type Props = {
  product: { id: string; slug: string; name: string; priceCentavos: number; image: string; size: string };
  designs: StickerDesign[];
};

// PK01: the buyer taps five stickers (src/lib/sticker-pack.ts). The counter reads "0 of 5 selected" and Add to
// cart only works at exactly five. Each pack added keeps its own mix; after adding, the picks clear so the next
// pack can be a different mix. The server checks the five codes again at checkout.
export function StickerPackPicker({ product, designs }: Props) {
  const { add } = useCart();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<CartToastData | null>(null);
  const [busy, setBusy] = useState(false);
  const toastId = useRef(0);

  const perDesign = maxPerDesign();
  const picked = Object.values(counts).reduce((a, b) => a + b, 0);
  const full = picked >= STICKER_PACK_SIZE;
  const selection = Object.entries(counts).flatMap(([code, n]) => Array.from({ length: n }, () => code));
  const ready = picked === STICKER_PACK_SIZE && !selectionProblem(selection, new Set(designs.map((d) => d.code)));

  const change = (code: string, delta: number) =>
    setCounts((c) => {
      const now = c[code] ?? 0;
      const total = Object.values(c).reduce((a, b) => a + b, 0);
      const next = Math.max(0, Math.min(perDesign, now + delta));
      if (delta > 0 && total >= STICKER_PACK_SIZE) return c;
      const out = { ...c, [code]: next };
      if (next === 0) delete out[code];
      return out;
    });

  function onAdd() {
    if (busy || !ready) return;
    const codes = normalizeSelection(selection);
    const { outcome, addedQuantity } = add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      size: product.size,
      quantity: 1,
      unitPriceCentavos: product.priceCentavos,
      image: product.image,
      selection: codes,
    });
    setToast({ id: ++toastId.current, ...toastFor(outcome, addedQuantity, { name: product.name, detail: describeSelection(codes), image: product.image, max: MAX_QTY }) });
    if (outcome === "added" || outcome === "merged") setCounts({});
    setBusy(true);
    window.setTimeout(() => setBusy(false), 600);
  }

  if (designs.length < STICKER_PACK_SIZE) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-300">The sticker pack is not available right now.</p>;
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="text-sm font-semibold">
          Choose {STICKER_PACK_SIZE} stickers{perDesign === 1 ? ", all different" : ""}
        </legend>
        <p className="mt-1 text-sm tabular-nums text-zinc-600 dark:text-zinc-300" aria-live="polite" data-testid="pack-count">
          <span className="font-bold text-zinc-950 dark:text-white">{picked}</span> of {STICKER_PACK_SIZE} selected
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {designs.map((d) => {
            const n = counts[d.code] ?? 0;
            const canAdd = !full && n < perDesign;
            const label = `${d.name} (${d.code})`;
            return (
              <li key={d.code}>
                {perDesign === 1 ? (
                  <button
                    type="button"
                    aria-pressed={n > 0}
                    aria-label={label}
                    disabled={n === 0 && !canAdd}
                    onClick={() => change(d.code, n > 0 ? -1 : 1)}
                    className={`flex w-full flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-not-allowed disabled:opacity-40 ${n > 0 ? "border-zinc-950 bg-brand-yellow/30 ring-2 ring-zinc-950 dark:border-white dark:ring-white" : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-700"}`}
                  >
                    <Tile d={d} />
                  </button>
                ) : (
                  <div className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center text-xs font-medium ${n > 0 ? "border-zinc-950 dark:border-white" : "border-zinc-200 dark:border-zinc-700"}`}>
                    <Tile d={d} />
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label={`Remove one ${label}`} disabled={n === 0} onClick={() => change(d.code, -1)} className="grid size-8 place-items-center rounded-full border border-zinc-300 disabled:opacity-40 dark:border-zinc-700">
                        <span aria-hidden="true">−</span>
                      </button>
                      <span className="w-4 tabular-nums" aria-label={`${n} of ${label}`}>
                        {n}
                      </span>
                      <button type="button" aria-label={`Add one ${label}`} disabled={!canAdd} onClick={() => change(d.code, 1)} className="grid size-8 place-items-center rounded-full border border-zinc-300 disabled:opacity-40 dark:border-zinc-700">
                        <span aria-hidden="true">+</span>
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div>
        <button
          type="button"
          onClick={onAdd}
          disabled={!ready}
          aria-disabled={busy || undefined}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-6 text-base font-semibold text-white transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-zinc-300 dark:bg-brand-yellow dark:text-zinc-950 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400"
        >
          {ready ? "Add pack to cart" : `Pick ${STICKER_PACK_SIZE - picked} more`}
        </button>
        {picked > 0 && (
          <button type="button" onClick={() => setCounts({})} className="mt-2 text-sm font-medium underline underline-offset-4">
            Clear picks
          </button>
        )}
      </div>
      <CartToast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

function Tile({ d }: { d: StickerDesign }) {
  return (
    <>
      {d.image ? <Image src={d.image} alt="" width={96} height={96} className="aspect-square w-full object-contain p-1" /> : <span className="aspect-square w-full" />}
      <span className="leading-tight">{d.name}</span>
      <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{d.code}</span>
    </>
  );
}
