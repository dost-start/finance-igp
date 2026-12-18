"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type CartToastData = {
  // Bumped on every press, so pressing Add again shows the pop-up again and restarts its timer.
  id: number;
  tone: "success" | "warning" | "error";
  title: string;
  detail?: string;
  image?: string;
};

const SHOW_MS = 4500;

// The pop-up after Add to cart (Dec 2026 meeting: the old one-line note was too easy to miss). It slides in near
// the top of the screen, names what was added, offers View cart, and closes on its own after a few seconds. Hovering
// or focusing it keeps it open; Escape or the close button dismisses it. Screen readers hear it through role=status.
export function CartToast({ toast, onClose }: { toast: CartToastData | null; onClose: () => void }) {
  // Paused while hovered or focused. Keyed to the pop-up shown, so closing one while hovered never leaves the
  // next one stuck open.
  const [pausedId, setPausedId] = useState<number | null>(null);
  const paused = toast !== null && pausedId === toast.id;
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!toast || paused) return;
    const t = window.setTimeout(() => closeRef.current(), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [toast, paused]);

  useEffect(() => {
    if (!toast) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [toast]);

  const ring =
    toast?.tone === "success"
      ? "border-emerald-300 dark:border-emerald-700"
      : toast?.tone === "warning"
        ? "border-amber-300 dark:border-amber-700"
        : "border-red-300 dark:border-red-700";

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 top-20 z-40 flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end">
      {toast && (
        <div
          key={toast.id}
          onMouseEnter={() => setPausedId(toast.id)}
          onMouseLeave={() => setPausedId(null)}
          onFocus={() => setPausedId(toast.id)}
          onBlur={() => setPausedId(null)}
          data-testid="cart-toast"
          className={`cart-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border-2 bg-white p-3 text-zinc-900 shadow-2xl shadow-zinc-950/20 dark:bg-zinc-900 dark:text-zinc-50 ${ring}`}
        >
          {toast.image ? (
            <Image src={toast.image} alt="" width={56} height={56} unoptimized className="size-14 shrink-0 rounded-xl bg-product-backdrop object-contain p-1" />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-semibold">
              {toast.tone === "success" ? (
                <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m4.5 10.5 3.5 3.5 7.5-8" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 20 20" className={`size-5 shrink-0 ${toast.tone === "warning" ? "text-amber-600" : "text-red-600"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 6.5v4.5M10 14h.01M8.6 3.2 2.3 14.5A1.6 1.6 0 0 0 3.7 17h12.6a1.6 1.6 0 0 0 1.4-2.5L11.4 3.2a1.6 1.6 0 0 0-2.8 0Z" />
                </svg>
              )}
              <span>{toast.title}</span>
            </p>
            {toast.detail ? <p className="mt-0.5 truncate text-sm text-zinc-600 dark:text-zinc-400">{toast.detail}</p> : null}
            <Link href="/cart" className="mt-2 inline-flex rounded-full bg-zinc-950 px-4 py-1.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-brand-yellow dark:text-zinc-950">
              View cart
            </Link>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

// What the pop-up says for each outcome of adding to the cart (src/lib/cart.ts addItemWithResult).
export function toastFor(
  outcome: "added" | "merged" | "capped" | "full",
  addedQuantity: number,
  what: { name: string; detail: string; image?: string; max: number },
): Omit<CartToastData, "id"> {
  if (outcome === "full") return { tone: "error", title: "Your cart is full", detail: "Remove something before adding more.", image: what.image };
  if (outcome === "capped" && addedQuantity === 0)
    return { tone: "warning", title: `You already have the most allowed (${what.max}) in your cart.`, detail: `${what.name} is at the limit, so nothing was added.`, image: what.image };
  if (outcome === "capped")
    return { tone: "warning", title: `Added ${addedQuantity}, limit of ${what.max} reached`, detail: `${what.name} · ${what.detail}`, image: what.image };
  return { tone: "success", title: "Added to your cart.", detail: `${what.name} · ${what.detail}`, image: what.image };
}
