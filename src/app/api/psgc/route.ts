import { psgc } from "@/lib/psgc";

// One level of the address list at a time, for the checkout dropdowns:
//   /api/psgc                         regions
//   /api/psgc?region=R                provinces of region R (empty for NCR)
//   /api/psgc?region=R&province=P     cities and municipalities (province "none" or empty: those in no province)
//   /api/psgc?city=C                  barangays of city C
//   /api/psgc?tree=1                  every list above barangays at once, keyed by the queries above
// The list changes once a quarter. The CDN keeps answers for a day (a new deployment clears it); browsers
// keep them for an hour, so a refreshed list reaches buyers soon after it ships.
const CODE = /^(\d{10}|none)$/;

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const region = q.get("region") ?? "";
  const province = q.get("province");
  const city = q.get("city") ?? "";
  for (const v of [region, province ?? "", city]) if (v && !CODE.test(v)) return Response.json({ error: "bad code" }, { status: 400 });

  if (q.get("tree") === "1") {
    return Response.json(
      { lists: psgc.upperLists() },
      { headers: { "Cache-Control": psgc.loaded ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" : "no-store" } },
    );
  }
  const items = city ? psgc.barangaysOf(city) : region && province !== null ? psgc.citiesOf(region, province) : region ? psgc.provincesOf(region) : psgc.regions();
  return Response.json(
    { items },
    { headers: { "Cache-Control": psgc.loaded ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" : "no-store" } },
  );
}
