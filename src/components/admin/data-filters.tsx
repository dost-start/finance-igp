"use client";

import { useEffect, useRef, useState } from "react";
import type { DataFilters } from "@/lib/data-tab";

// Every field and button shares one height, so labels, boxes and buttons line up.
const fieldClass =
  "mt-1.5 block h-11 w-full min-w-0 appearance-none rounded-xl border border-zinc-300 bg-white px-3.5 text-sm leading-none outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950 dark:[color-scheme:dark]";
const labelClass = "block text-sm font-medium leading-5";
const primaryButton =
  "inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-sky-800 px-6 text-sm font-bold text-white transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700";
const rowClass = "grid gap-3";

function Chevron({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className={className}>
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

type Mode = "month" | "range";

// Closing plays a short ease-out (admin.css, data-closing) before the dropdown actually shuts. People who ask for
// less motion skip the wait.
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

// The date picker for the Data tab: a filter icon beside the period heading that opens a small dropdown. It shows
// one way of picking at a time: a month and week, or custom dates. Both are plain GET forms, so the view lives in
// the address and can be shared or bookmarked. A click outside or Escape closes it.
export function DataFiltersPanel({ f }: { f: DataFilters }) {
  const [mode, setMode] = useState<Mode>(f.from ? "range" : "month");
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
  const tab = (m: Mode, text: string) => (
    <button
      type="button"
      role="tab"
      id={`d-tab-${m}`}
      aria-selected={mode === m}
      aria-controls={`d-panel-${m}`}
      onClick={() => setMode(m)}
      className={`relative z-10 flex-1 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
        mode === m ? "text-zinc-950 dark:text-white" : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
      }`}
    >
      {text}
    </button>
  );

  return (
    <details ref={ref} className="group relative">
      <summary
        onClick={(e) => {
          if (ref.current?.open) {
            e.preventDefault();
            closeDropdown(ref.current);
          }
        }}
        aria-label="Filter dates"
        title="Filter dates"
        className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 group-open:bg-brand-yellow group-open:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50 dark:group-open:text-zinc-950 [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 4.5h13l-5 6v4.5l-3 1.5v-6l-5-6Z" />
        </svg>
      </summary>

      <div className="data-pop absolute -right-1 z-20 mt-2.5 w-[min(22rem,calc(100vw-2.5rem))] rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div role="tablist" aria-label="How to pick dates" className="relative flex rounded-full bg-zinc-100 p-1 dark:bg-zinc-800">
          {/* The white pill slides under whichever tab is picked. */}
          <span
            aria-hidden="true"
            className="data-tab-pill absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-sm dark:bg-zinc-700"
            style={{ transform: mode === "range" ? "translateX(100%)" : "translateX(0)" }}
          />
          {tab("month", "By month")}
          {tab("range", "Custom dates")}
        </div>

        <form
          method="get"
          action="/admin/data"
          role="tabpanel"
          id="d-panel-month"
          aria-labelledby="d-tab-month"
          hidden={mode !== "month"}
          className={`data-panel mt-4 ${rowClass}`}
        >
          <div>
            <label htmlFor="d-month" className={labelClass}>
              Month
            </label>
            <input id="d-month" name="month" type="month" defaultValue={f.month} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="d-week" className={labelClass}>
              Week
            </label>
            <div className="relative mt-1.5">
              <select id="d-week" name="week" defaultValue={f.from ? "" : (f.week ?? "")} className={`${fieldClass} !mt-0 pr-10`}>
                <option value="">Whole month</option>
                {[1, 2, 3, 4, 5].map((w) => (
                  <option key={w} value={w}>
                    {w === 5 ? "Week 5 (29th to month end)" : `Week ${w} (${(w - 1) * 7 + 1}-${w * 7})`}
                  </option>
                ))}
              </select>
              <Chevron className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
            </div>
          </div>
          <button type="submit" className={`${primaryButton} mt-1`}>
            Show
          </button>
        </form>

        <form
          method="get"
          action="/admin/data"
          role="tabpanel"
          id="d-panel-range"
          aria-labelledby="d-tab-range"
          hidden={mode !== "range"}
          className={`data-panel mt-4 ${rowClass}`}
        >
          <div>
            <label htmlFor="d-from" className={labelClass}>
              From
            </label>
            <input id="d-from" name="from" type="date" required defaultValue={f.from ?? ""} className={fieldClass} />
          </div>
          <div>
            <label htmlFor="d-to" className={labelClass}>
              To
            </label>
            <input id="d-to" name="to" type="date" required defaultValue={f.to ?? ""} className={fieldClass} />
          </div>
          <button type="submit" className={`${primaryButton} mt-1`}>
            Show range
          </button>
        </form>
      </div>
    </details>
  );
}
