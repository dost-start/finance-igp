import Link from "next/link";

// Shown when an admin page calls notFound() (a mistyped or old order link). It sits inside the admin layout, so the
// sidebar stays and this does not fall through to the buyer shop's 404.
export default function AdminNotFound() {
  return (
    <main>
      <h1 className="text-3xl font-extrabold tracking-tight">That page could not be found</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">The link may be mistyped, or the order it points to does not exist. Orders are listed on the Orders page.</p>
      <p className="mt-4">
        <Link href="/admin" className="inline-block rounded-full bg-sky-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700">
          Back to Orders
        </Link>
      </p>
    </main>
  );
}
