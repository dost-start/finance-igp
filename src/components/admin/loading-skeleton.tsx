// A quiet stand-in while an admin page loads: a few muted blocks instead of a "Loading…" line that flashes.
// The wording is for screen readers only. Every <Suspense> boundary keeps its fallback (cacheComponents needs it).
export function LoadingSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" className="animate-pulse space-y-3 py-1">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="h-8 w-48 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div aria-hidden="true" className="h-4 w-full max-w-md rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70" />
      <div aria-hidden="true" className="h-40 w-full max-w-3xl rounded-2xl bg-zinc-200/50 dark:bg-zinc-800/50" />
    </div>
  );
}
