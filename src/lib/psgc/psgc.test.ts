import { describe, expect, it } from "vitest";
import { isRegionCode } from "../regions";
import { createPsgc, NO_PROVINCE, type PsgcData } from "./model";
import fixture from "./test-fixture.json";
import real from "./psgc.json";

const p = createPsgc(fixture as unknown as PsgcData);

describe("PSGC address list (fixture)", () => {
  it("skips the province for NCR and lists its cities from the region", () => {
    expect(p.provincesOf("1300000000")).toEqual([]);
    expect(p.citiesOf("1300000000", "").map((c) => c.name)).toEqual(["City of Testmanila"]);
  });
  it("offers 'Cities not in a province' only where such cities exist", () => {
    expect(p.provincesOf("0700000000").map((x) => x.code)).toEqual(["0702200000", NO_PROVINCE]);
    expect(p.citiesOf("0700000000", NO_PROVINCE).map((c) => c.name)).toEqual(["Loose City"]);
    expect(p.citiesOf("0700000000", "0702200000").map((c) => c.name)).toEqual(["Test City", "Testtown"]);
  });
  it("lists regions in the standard order, NCR first", () => {
    expect(p.regions().map((r) => r.code)).toEqual(["1300000000", "0700000000"]);
    const swapped = createPsgc({ ...(fixture as unknown as PsgcData), regions: [...(fixture as unknown as PsgcData).regions].reverse() });
    expect(swapped.regions()[0].code).toBe("1300000000");
  });
  it("preloads every list above barangays under the exact query the checkout asks for", () => {
    expect(p.upperLists()).toEqual({
      "": p.regions(),
      "?region=1300000000&province=": p.citiesOf("1300000000", ""),
      "?region=0700000000": p.provincesOf("0700000000"),
      "?region=0700000000&province=0702200000": p.citiesOf("0700000000", "0702200000"),
      [`?region=0700000000&province=${NO_PROVINCE}`]: p.citiesOf("0700000000", NO_PROVINCE),
    });
  });
  it("accepts a real chain of codes and returns the names", () => {
    const r = p.resolve({ region: "1300000000", province: "", city: "1380600000", barangay: "1380601002" });
    expect(r).toEqual({ ok: true, address: { region: { code: "1300000000", name: "National Capital Region (NCR)" }, province: null, city: { code: "1380600000", name: "City of Testmanila" }, barangay: { code: "1380601002", name: "Barangay 2" } } });
    expect(p.resolve({ region: "0700000000", province: NO_PROVINCE, city: "0799900000", barangay: "0799900001" }).ok).toBe(true);
  });
  it("refuses codes that do not nest, naming the first wrong dropdown", () => {
    const bad = (input: Parameters<typeof p.resolve>[0]) => {
      const r = p.resolve(input);
      return r.ok ? null : r.error.field;
    };
    expect(bad({ region: "9900000000", province: "", city: "1380600000", barangay: "1380601001" })).toBe("addrRegion");
    expect(bad({ region: "0700000000", province: "", city: "0730600000", barangay: "0730600001" })).toBe("addrProvince");
    expect(bad({ region: "1300000000", province: "", city: "0730600000", barangay: "0730600001" })).toBe("addrCity");
    expect(bad({ region: "0700000000", province: NO_PROVINCE, city: "0702201000", barangay: "0702201001" })).toBe("addrCity");
    expect(bad({ region: "1300000000", province: "", city: "1380600000", barangay: "0730600001" })).toBe("addrBarangay");
  });
});

// Runs once the real PSA list is in place (scripts/build-psgc.py).
describe.skipIf((real as unknown as PsgcData).regions.length === 0)("PSGC address list (PSA data)", () => {
  const data = real as unknown as PsgcData;
  const psa = createPsgc(data);
  it("every region starts a valid Order ID", () => {
    for (const [code] of data.regions) expect(isRegionCode(code.slice(0, 2)), code).toBe(true);
  });
  it("every city sits in a known region and province, and every barangay in a known city", () => {
    const regions = new Set(data.regions.map(([c]) => c.slice(0, 2)));
    const provinces = new Set(data.provinces.map(([c]) => c));
    for (const [code, , province, region] of data.cities) {
      expect(regions.has(region), code).toBe(true);
      if (province) expect(provinces.has(province), code).toBe(true);
    }
    const cities = new Set(data.cities.map(([c]) => c));
    for (const city of Object.keys(data.barangays)) expect(cities.has(city), city).toBe(true);
  });
  it("NCR has no provinces and every city has barangays", () => {
    expect(psa.provincesOf("1300000000")).toEqual([]);
    expect(data.cities.filter(([code]) => !data.barangays[code]?.length).map(([, name]) => name)).toEqual([]);
  });
  it("the preloaded lists cover every city exactly once", () => {
    const lists = psa.upperLists();
    const cityCodes = Object.entries(lists).filter(([q]) => q.includes("province=")).flatMap(([, items]) => items.map((c) => c.code));
    expect(cityCodes.length).toBe(data.cities.length);
    expect(new Set(cityCodes).size).toBe(data.cities.length);
  });
});
