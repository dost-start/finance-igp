import { REGIONS } from "../regions";
// The Philippine Standard Geographic Code list (PSA), as written by scripts/build-psgc.py. Pure functions over
// the data so they can be tested with a small fixture; src/lib/psgc/index.ts binds them to the real list.
export type PsgcData = {
  source: string;
  regions: [code: string, name: string][];
  provinces: [code: string, name: string, region: string][];
  cities: [code: string, name: string, province: string | null, region: string][];
  barangays: Record<string, [code: string, name: string][]>;
};

// Regions go out in the standard order, NCR first, which is the order of REGIONS (matched by the two-digit
// code). Anything not listed goes last.
const ORDER: string[] = REGIONS.map((r) => r.code);
const rank = (code: string) => {
  const i = ORDER.indexOf(code.slice(0, 2));
  return i === -1 ? ORDER.length : i;
};

export type Place = { code: string; name: string };

// The Province dropdown's entry for cities that sit in no province outside NCR (rare; see the build script).
export const NO_PROVINCE = "none";
export const NO_PROVINCE_LABEL = "Cities not in a province";

export type ResolvedAddress = {
  region: Place;
  province: Place | null;
  city: Place;
  barangay: Place;
};

export type ResolveError = { field: "addrRegion" | "addrProvince" | "addrCity" | "addrBarangay"; message: string };

export function createPsgc(data: PsgcData) {
  const regions = new Map(data.regions.map(([code, name]) => [code, name]));
  const provinces = new Map(data.provinces.map(([code, name, region]) => [code, { name, region }]));
  const cities = new Map(data.cities.map(([code, name, province, region]) => [code, { name, province, region }]));
  const r2 = (regionCode: string) => regionCode.slice(0, 2);

  return {
    loaded: data.regions.length > 0,
    source: data.source,

    regions: (): Place[] => data.regions.map(([code, name]) => ({ code, name })).sort((a, b) => rank(a.code) - rank(b.code)),

    // A region's provinces, plus "Cities not in a province" when it has such cities. NCR has none, so an
    // empty list means the Province dropdown is skipped and the cities come straight from the region.
    provincesOf(regionCode: string): Place[] {
      const list = data.provinces.filter((p) => p[2] === r2(regionCode)).map(([code, name]) => ({ code, name }));
      if (list.length === 0) return [];
      const loose = data.cities.some((c) => c[3] === r2(regionCode) && c[2] === null);
      return loose ? [...list, { code: NO_PROVINCE, name: NO_PROVINCE_LABEL }] : list;
    },

    citiesOf(regionCode: string, provinceCode: string | null): Place[] {
      const province = provinceCode === NO_PROVINCE || provinceCode === "" ? null : provinceCode;
      return data.cities.filter((c) => c[3] === r2(regionCode) && c[2] === province).map(([code, name]) => ({ code, name }));
    },

    // Every list above the barangay level, keyed by the exact /api/psgc query the checkout asks for
    // ("" for regions, "?region=R" for provinces, "?region=R&province=P" for cities). The checkout loads this once
    // (about 18 KB gzipped) so Province and City fill in the moment a region or province is picked. A list that
    // is still loading can't be opened usefully: the browser shows only "Loading…" and doesn't refresh it.
    upperLists(): Record<string, Place[]> {
      const out: Record<string, Place[]> = { "": this.regions() };
      for (const [region] of data.regions) {
        const provinces = this.provincesOf(region);
        if (provinces.length === 0) {
          out[`?region=${region}&province=`] = this.citiesOf(region, "");
          continue;
        }
        out[`?region=${region}`] = provinces;
        for (const p of provinces) out[`?region=${region}&province=${p.code}`] = this.citiesOf(region, p.code);
      }
      return out;
    },

    barangaysOf: (cityCode: string): Place[] => (data.barangays[cityCode] ?? []).map(([code, name]) => ({ code, name })),

    // The server's check of the four dropdowns: every code must be real and belong to the one above it.
    resolve(input: { region: string; province: string; city: string; barangay: string }): { ok: true; address: ResolvedAddress } | { ok: false; error: ResolveError } {
      const regionName = regions.get(input.region);
      if (!regionName) return { ok: false, error: { field: "addrRegion", message: "Choose your region" } };
      const hasProvinces = data.provinces.some((p) => p[2] === r2(input.region));
      let province: Place | null = null;
      if (hasProvinces) {
        if (input.province !== NO_PROVINCE) {
          const p = provinces.get(input.province);
          if (!p || p.region !== r2(input.region)) return { ok: false, error: { field: "addrProvince", message: "Choose your province" } };
          province = { code: input.province, name: p.name };
        }
      }
      const c = cities.get(input.city);
      if (!c || c.region !== r2(input.region) || c.province !== (province?.code ?? null)) return { ok: false, error: { field: "addrCity", message: "Choose your city or municipality" } };
      const b = (data.barangays[input.city] ?? []).find(([code]) => code === input.barangay);
      if (!b) return { ok: false, error: { field: "addrBarangay", message: "Choose your barangay" } };
      return { ok: true, address: { region: { code: input.region, name: regionName }, province, city: { code: input.city, name: c.name }, barangay: { code: b[0], name: b[1] } } };
    },
  };
}

export type Psgc = ReturnType<typeof createPsgc>;
