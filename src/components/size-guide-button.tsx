"use client";

import { useRef } from "react";
import { guideCell, type SizeGuide } from "@/lib/size-guide";

// "Size guide" button beside the Size label. It opens a native modal <dialog>: the browser moves focus in, keeps Tab
// inside, closes on Escape and returns focus to this button, which is what the keyboard needs.
export function SizeGuideButton({ guide }: { guide: SizeGuide }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="rounded-full px-2 py-1 text-sm font-medium text-sky-800 underline underline-offset-4 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:text-sky-300 dark:hover:bg-zinc-800"
      >
        Size guide
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="size-guide-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close(); // a click on the dimmed backdrop
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/60 sm:p-7 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="size-guide-title" className="text-xl font-extrabold tracking-tight">
            {guide.title}
          </h2>
          <button
            type="button"
            autoFocus
            onClick={() => dialog.current?.close()}
            className="shrink-0 rounded-full border border-zinc-300 px-4 py-1.5 text-sm font-semibold hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-600 dark:hover:bg-zinc-800"
          >
            Close
          </button>
        </div>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          PH sizes, in inches, measured laid flat. Chest around is the width x 2.
          {guide.tolerance ? ` Allow ${guide.tolerance} in either way.` : ""}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[0.8125rem] sm:text-sm tabular-nums">
            <caption className="sr-only">{guide.title}</caption>
            <thead>
              <tr className="border-b border-zinc-300 dark:border-zinc-600">
                <th scope="col" className="py-2 pr-1.5 font-semibold">
                  Size
                </th>
                {guide.columns.map((c) => (
                  <th key={c.key} scope="col" className="px-1 py-2 sm:px-2 font-semibold">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {guide.rows.map((r) => (
                <tr key={r.size} className="border-b border-zinc-200 last:border-0 dark:border-zinc-800">
                  <th scope="row" className="py-2 pr-1.5 font-semibold">
                    {r.size}
                  </th>
                  {guide.columns.map((c) => (
                    <td key={c.key} className="px-1 py-2 sm:px-2">
                      {guideCell(r, c.key)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-4 space-y-1 text-sm text-zinc-700 dark:text-zinc-300">
          {guide.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
