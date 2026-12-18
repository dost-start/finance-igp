import { describe, expect, it } from "vitest";
import { dataQuery, dataRange, manilaDate, manilaDayStart, parseDataFilters, summarize, weekBounds, type DataItem, type DataOrder } from "./data-tab";

const now = new Date("2027-01-15T04:00:00Z");

describe("data tab filters", () => {
  it("defaults to the current Manila month, whole month", () => {
    expect(parseDataFilters({}, new Date("2027-01-31T17:00:00Z"))).toEqual({ month: "2027-02", week: null, from: null, to: null });
    expect(parseDataFilters({}, now).month).toBe("2027-01");
  });

  it("takes a week 1-5 and ignores anything else", () => {
    expect(parseDataFilters({ month: "2027-01", week: "3" }, now).week).toBe(3);
    expect(parseDataFilters({ month: "2027-01", week: "6" }, now).week).toBeNull();
    expect(parseDataFilters({ month: "2027-13" }, now).month).toBe("2027-01");
  });

  it("takes a custom range only when both dates are real, and puts them in order", () => {
    expect(parseDataFilters({ from: "2027-01-20", to: "2027-01-10" }, now)).toMatchObject({ from: "2027-01-10", to: "2027-01-20" });
    expect(parseDataFilters({ from: "2027-02-30", to: "2027-03-01" }, now)).toMatchObject({ from: null, to: null });
    expect(parseDataFilters({ from: "2027-01-10" }, now)).toMatchObject({ from: null, to: null });
  });
});

describe("Manila days", () => {
  it("counts a late-evening UTC moment on the next Manila day", () => {
    expect(manilaDate(new Date("2027-01-09T16:30:00Z"))).toBe("2027-01-10");
    expect(manilaDayStart("2027-01-10").toISOString()).toBe("2027-01-09T16:00:00.000Z");
  });
});

describe("weeks of a month", () => {
  it("splits a month into 7-day weeks with week 5 to the end", () => {
    expect(weekBounds("2027-01", 1)).toEqual({ first: "2027-01-01", last: "2027-01-07" });
    expect(weekBounds("2027-01", 4)).toEqual({ first: "2027-01-22", last: "2027-01-28" });
    expect(weekBounds("2027-01", 5)).toEqual({ first: "2027-01-29", last: "2027-01-31" });
    expect(weekBounds("2028-02", 5)).toEqual({ first: "2028-02-29", last: "2028-02-29" });
    // February 2027 has no week 5, so its days are never counted twice: the filter falls back to the whole month.
    expect(parseDataFilters({ month: "2027-02", week: "5" }).week).toBeNull();
    expect(parseDataFilters({ month: "2028-02", week: "5" }).week).toBe(5);
  });

  it("lists every Manila day of the range", () => {
    const r = dataRange({ month: "2027-01", week: 2, from: null, to: null });
    expect(r.days).toEqual(["2027-01-08", "2027-01-09", "2027-01-10", "2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14"]);
    expect(r.label).toContain("Week 2 of January 2027");
    expect(dataRange({ month: "2027-01", week: null, from: null, to: null }).days).toHaveLength(31);
  });

  it("caps a very long custom range", () => {
    const r = dataRange({ month: "2027-01", week: null, from: "2025-01-01", to: "2027-01-01" });
    expect(r.days).toHaveLength(370);
    expect(r.label).toContain("first 370 days");
  });
});

describe("summarize", () => {
  const at = (s: string) => new Date(s);
  const orders: DataOrder[] = [
    { id: "a", createdAt: at("2027-01-08T01:00:00Z"), totalCentavos: 60000, region: "NCR", yearLevel: "2nd year" },
    { id: "b", createdAt: at("2027-01-08T20:00:00Z"), totalCentavos: 15000, region: "NCR", yearLevel: "" },
    { id: "c", createdAt: at("2027-01-12T03:00:00Z"), totalCentavos: 45000, region: "Central Visayas", yearLevel: "2nd year" },
    { id: "late", createdAt: at("2027-01-14T16:30:00Z"), totalCentavos: 99900, region: "NCR", yearLevel: "Alumni" }, // Jan 15 in Manila
  ];
  const items: DataItem[] = [
    { orderUuid: "a", product: "Tee", quantity: 1, unitPriceCentavos: 45000 },
    { orderUuid: "a", product: "Sticker Pack", quantity: 1, unitPriceCentavos: 15000 },
    { orderUuid: "b", product: "Sticker Pack", quantity: 1, unitPriceCentavos: 15000 },
    { orderUuid: "c", product: "Tee", quantity: 1, unitPriceCentavos: 45000 },
    { orderUuid: "late", product: "Jacket", quantity: 1, unitPriceCentavos: 99900 },
  ];
  const s = summarize(orders, items, dataRange({ month: "2027-01", week: 2, from: null, to: null }));

  it("counts only orders inside the Manila week", () => {
    expect(s.orders).toBe(3);
    expect(s.pieces).toBe(4);
    expect(s.centavos).toBe(120000);
  });

  it("adds up per product, region and year level", () => {
    expect(s.byProduct).toEqual([
      { label: "Tee", orders: 2, pieces: 2, centavos: 90000 },
      { label: "Sticker Pack", orders: 2, pieces: 2, centavos: 30000 },
    ]);
    expect(s.byRegion.map((b) => [b.label, b.orders])).toEqual([["NCR", 2], ["Central Visayas", 1]]);
    expect(s.byYearLevel.map((b) => [b.label, b.orders])).toEqual([["2nd year", 2], ["Not asked (older orders)", 1]]);
  });

  it("gives a point for every day, zero when nothing came in", () => {
    expect(s.daily).toHaveLength(7);
    expect(s.daily[0]).toEqual({ date: "2027-01-08", orders: 1 });
    expect(s.daily[1]).toEqual({ date: "2027-01-09", orders: 1 });
    expect(s.daily[2].orders).toBe(0);
  });

  it("writes the filters back as a query", () => {
    expect(dataQuery({ month: "2027-01", week: 2, from: null, to: null })).toBe("?month=2027-01&week=2");
    expect(dataQuery({ month: "2027-01", week: null, from: "2027-01-01", to: "2027-01-05" })).toBe("?from=2027-01-01&to=2027-01-05");
  });
});
