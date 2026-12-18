import { describe, expect, it } from "vitest";
import { fieldError } from "./checkout";
import { YEAR_LEVELS, yearLevelLabel } from "./year-level";

describe("year level", () => {
  it("offers the seven agreed choices", () => {
    expect(YEAR_LEVELS.map(([, l]) => l)).toEqual(["1st year", "2nd year", "3rd year", "4th year", "Graduate studies", "Alumni", "Non-DOST scholar"]);
  });

  it("is required at checkout and only takes a listed key", () => {
    expect(fieldError("yearLevel", "")).toBe("Choose your year level");
    expect(fieldError("yearLevel", "5th_year")).toBe("Choose your year level");
    expect(fieldError("yearLevel", "alumni")).toBeNull();
  });

  it("reads a stored key as its label, and an older order as blank", () => {
    expect(yearLevelLabel("graduate")).toBe("Graduate studies");
    expect(yearLevelLabel(null)).toBe("");
  });
});
