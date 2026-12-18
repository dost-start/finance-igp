import { Suspense } from "react";
import Link from "next/link";
import { Landing, type LineupItem } from "@/components/landing";
import { StartIntro } from "@/components/start-intro";
import { getAdmin } from "@/lib/admin";
import { getActiveProducts } from "@/lib/catalog";
import { resolvePreview } from "@/lib/launch";

// Reading the query and the session makes this part dynamic, so it sits in its own Suspense boundary. The
// fallback is the normal landing page, so buyers get it at once and never see a loading state.
async function PreviewLanding({ lineup, searchParams }: { lineup: LineupItem[]; searchParams: PageProps<"/launch">["searchParams"] }) {
  const sp = await searchParams;
  // Only look up the session when a preview was asked for; a buyer's request never reaches it.
  const asked = sp.preview;
  const preview = asked ? resolvePreview(asked, (await getAdmin()) !== null) : null;
  if (!preview) return <Landing lineup={lineup} />;
  return (
    <>
      <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
        <span>Preview — buyers don&apos;t see this</span>
        <Link href="/launch" className="font-bold underline underline-offset-2">Exit preview</Link>
      </div>
      <Landing lineup={lineup} preview={preview} />
    </>
  );
}

// The landing page (PRD FR07.01 to 07.06). The page itself stays static and fast; the countdown, the
// launch view and the closed-store banner come from /api/store once it is open in the browser.
export default async function Home({ searchParams }: PageProps<"/launch">) {
  const products = await getActiveProducts();
  const lineup: LineupItem[] = products.slice(0, 8).map((p) => ({
    slug: p.slug,
    name: p.name,
    image: p.images[0]?.url ?? "/products/jacket.svg",
    priceCentavos: p.priceCentavos,
    soldOut: p.sizes.every((s) => !s.available),
  }));
  return (
    <>
      <StartIntro />
      <Suspense fallback={<Landing lineup={lineup} />}>
        <PreviewLanding lineup={lineup} searchParams={searchParams} />
      </Suspense>
    </>
  );
}
