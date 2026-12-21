"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Closing plays the same short ease-out as the Data tab's date picker (admin.css, data-closing). People who ask
// for less motion skip the wait.
function closeDropdown(d: HTMLDetailsElement | null, focusSummary = false) {
  if (!d?.open || d.hasAttribute("data-closing")) return;
  const shut = () => {
    d.removeAttribute("data-closing");
    d.open = false;
    if (focusSummary) d.querySelector("summary")?.focus();
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return shut();
  d.setAttribute("data-closing", "");
  window.setTimeout(shut, 100);
}

// A "Filters" button that opens a small panel under it. On a phone the panel spans the nearest positioned
// ancestor (the toolbar row) so it stays on screen. The panel's fields belong to whatever form the button
// sits in, so applying them is a normal form submit. A click outside or Escape closes it. `count` is how many
// filters are on; it shows as a yellow badge on the button.
export function FilterDropdown({ count, children }: { count: number; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) closeDropdown(ref.current);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDropdown(ref.current, true);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="group sm:relative">
      <summary
        onClick={(e) => {
          if (ref.current?.open) {
            e.preventDefault();
            closeDropdown(ref.current);
          }
        }}
        className="flex h-10 shrink-0 cursor-pointer list-none items-center gap-2 rounded-full border border-zinc-300 bg-white px-3 sm:px-4 text-sm font-semibold text-zinc-700 transition-colors hover:border-zinc-400 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 group-open:border-brand-yellow group-open:bg-brand-yellow group-open:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:text-white dark:group-open:text-zinc-950 [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 4.5h13l-5 6v4.5l-3 1.5v-6l-5-6Z" />
        </svg>
        <span className="hidden sm:inline">Filters</span>
        <span className="sr-only sm:hidden">Filters</span>
        {count > 0 && (
          <span className="grid min-w-5 place-items-center rounded-full bg-zinc-950 px-1.5 text-xs font-bold text-white tabular-nums dark:bg-white dark:text-zinc-950">
            <span className="sr-only">, </span>
            {count}
            <span className="sr-only"> on</span>
          </span>
        )}
      </summary>
      <div className="data-pop absolute inset-x-0 z-20 mt-2.5 rounded-2xl sm:inset-x-auto sm:right-0 sm:w-[min(24rem,calc(100vw-2.5rem))] border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        {children}
      </div>
    </details>
  );
}
