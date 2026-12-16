import { psgc } from "@/lib/psgc";

// One level of the address list at a time, for the checkout dropdowns:
//   /api/psgc                         regions
//   /api/psgc?region=R                provinces of region R (empty for NCR)
//   /api/psgc?region=R&province=P     cities and municipalities (province "none" or empty: those in no province)
//   /api/psgc?city=C                  barangays of city C
// The list changes once a quarter, so browsers and the CDN keep answers for a day.
const CODE = /^(\d{10}|none)$/;

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const region = q.get("region") ?? "";
  const province = q.get("province");
  const city = q.get("city") ?? "";
  for (const v of [region, province ?? "", city]) if (v && !CODE.test(v)) return Response.json({ error: "bad code" }, { status: 400 });

  const items = city ? psgc.barangaysOf(city) : region && province !== null ? psgc.citiesOf(region, province) : region ? psgc.provincesOf(region) : psgc.regions();
  return Response.json(
    { items },
    { headers: { "Cache-Control": psgc.loaded ? "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" : "no-store" } },
  );
}
