import { setLaunchDate } from "@/app/admin/extras-actions";
import { formatLaunch, hasLaunched, isoToManilaInput } from "@/lib/launch";

// The launch date. The landing page counts down to it and switches to the launch view when it arrives.
export function LaunchCard({ launchAt }: { launchAt: string }) {
  const live = hasLaunched(launchAt);
  return (
    <section aria-label="Launch date" className="lift-card rounded-2xl border border-zinc-200/70 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Launch date: {formatLaunch(launchAt)}</h2>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            {live ? "The landing page is showing the launch view." : "The landing page is counting down to it."}
          </p>
        </div>
        <form action={setLaunchDate} className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="launchAt" className="text-sm font-medium">
              New date and time (Manila)
            </label>
            <input id="launchAt" name="launchAt" type="datetime-local" required defaultValue={isoToManilaInput(launchAt)} className="mt-1 block rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950" />
          </div>
          <button type="submit" className="rounded-full bg-sky-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700">
            Save launch date
          </button>
        </form>
      </div>
      {/* Display-only previews: they change no setting and only signed-in admins see them. */}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-zinc-200/70 pt-4 dark:border-zinc-800">
        <span className="text-sm font-medium">Preview the landing page</span>
        <a href="/launch?preview=countdown" target="_blank" rel="noopener" className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Preview countdown<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <a href="/launch?preview=live" target="_blank" rel="noopener" className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-700 dark:hover:bg-zinc-800">
          Preview launch day<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">Only you see these. Buyers see no change.</span>
      </div>
    </section>
  );
}
