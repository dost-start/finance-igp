import { describe, expect, it } from "vitest";
import { capPhoneInput, normalizePhone } from "./phone";

describe("capPhoneInput", () => {
  it("allows 10 digits after a leading 0", () => {
    expect(capPhoneInput("09944875346333333333")).toBe("09944875346");
  });
  it("allows 10 digits after +63 or 63", () => {
    expect(capPhoneInput("+63994487534633")).toBe("+639944875346");
    expect(capPhoneInput("63994487534633")).toBe("639944875346");
  });
  it("allows 10 digits with no prefix", () => {
    expect(capPhoneInput("99448753463")).toBe("9944875346");
  });
  it("keeps only digits and a leading +", () => {
    expect(capPhoneInput("0917 123 4567 89")).toBe("09171234567");
    expect(capPhoneInput("+63 (917) 123-4567")).toBe("+639171234567");
    expect(capPhoneInput("09a17b+")).toBe("0917");
    expect(capPhoneInput("abc")).toBe("");
  });
  it("leaves short and empty input alone", () => {
    expect(capPhoneInput("")).toBe("");
    expect(capPhoneInput("+6")).toBe("+6");
    expect(capPhoneInput("0917")).toBe("0917");
  });
  it("never cuts a number the checkout accepts", () => {
    for (const ok of ["09171234567", "9171234567", "639171234567", "+639171234567", "+63 917 123 4567", "0917-123-4567"]) {
      expect(normalizePhone(ok)).not.toBeNull();
      expect(normalizePhone(capPhoneInput(ok))).toBe(normalizePhone(ok));
    }
  });
});
