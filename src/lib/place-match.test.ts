import { describe, expect, it } from "vitest";
import { matchPlaces, normalizePlace, settledPlace } from "./place-match";

const list = [
  { code: "1", name: "Barangay 1" },
  { code: "10", name: "Barangay 10" },
  { code: "2", name: "San Antonio" },
  { code: "3", name: "Santo Niño" },
  { code: "4", name: "Poblacion" },
  { code: "5", name: "Bagong Silang (Pob.)" },
  { code: "6", name: "Antipolo" },
];

describe("normalizePlace", () => {
  it("drops case, accents, punctuation and a Barangay prefix", () => {
    expect(normalizePlace("  Santo  Niño ")).toBe("santo nino");
    expect(normalizePlace("Brgy. 12")).toBe("12");
    expect(normalizePlace("bgy 12")).toBe("12");
    expect(normalizePlace("Barangay 12")).toBe("12");
    expect(normalizePlace("Bagong Silang (Pob.)")).toBe("bagong silang pob");
  });

  it("keeps a name that only starts with the same letters as the prefix", () => {
    expect(normalizePlace("Bryant")).toBe("bryant");
  });
});

describe("matchPlaces", () => {
  it("returns the whole list for an empty query", () => {
    expect(matchPlaces(list, "  ")).toBe(list);
  });

  it("puts a word start before a match inside a word", () => {
    expect(matchPlaces(list, "anto").map((p) => p.name)).toEqual(["San Antonio", "Santo Niño"]);
  });

  it("ranks a later word's start above a match inside a word", () => {
    expect(matchPlaces(list, "anti").map((p) => p.name)).toEqual(["Antipolo"]);
    expect(matchPlaces(list, "ant").map((p) => p.name)).toEqual(["Antipolo", "San Antonio", "Santo Niño"]);
  });

  it("finds numbered barangays with or without the prefix", () => {
    expect(matchPlaces(list, "brgy 1").map((p) => p.code)).toEqual(["1", "10"]);
    expect(matchPlaces(list, "10").map((p) => p.code)).toEqual(["10"]);
  });

  it("ignores accents in what was typed", () => {
    expect(matchPlaces(list, "niño").map((p) => p.code)).toEqual(["3"]);
    expect(matchPlaces(list, "nino").map((p) => p.code)).toEqual(["3"]);
  });

  it("returns nothing when nothing matches", () => {
    expect(matchPlaces(list, "zzz")).toEqual([]);
  });
});

describe("settledPlace", () => {
  it("settles on the only match", () => {
    expect(settledPlace(list, "polo")?.code).toBe("6");
  });

  it("settles on an exact name even when longer names also match", () => {
    expect(settledPlace(list, "Barangay 1")?.code).toBe("1");
    expect(settledPlace(list, "1")?.code).toBe("1");
  });

  it("does not settle while more than one place fits", () => {
    expect(settledPlace(list, "san")).toBeNull();
  });

  it("picks the only barangay of a city with nothing typed", () => {
    expect(settledPlace([list[0]], "")?.code).toBe("1");
    expect(settledPlace(list, "")).toBeNull();
  });
});
