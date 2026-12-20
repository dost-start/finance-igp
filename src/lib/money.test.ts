import { describe, expect, it } from "vitest";
import { formatPeso, lineTotal } from "./money";

describe("money", () => {
  it("formats whole pesos without decimals and keeps centavos when present", () => {
    expect(formatPeso(45000)).toBe("₱450");
    expect(formatPeso(45050)).toBe("₱450.50");
  });
  it("multiplies in integer centavos", () => {
    expect(lineTotal(3000, 4)).toBe(12000);
  });
  it("rejects bad input", () => {
    expect(() => lineTotal(3000, 0)).toThrow();
    expect(() => lineTotal(30.5, 1)).toThrow();
  });
});

import { manilaToday, parseManilaDate, parsePesos, pesosField } from "./money";

describe("parsePesos", () => {
  it("is exact in centavos", () => {
    expect(parsePesos("19.99")).toBe(1999);
    expect(parsePesos("0.10")).toBe(10);
    expect(parsePesos("1.1")).toBe(110);
    expect(parsePesos("1,250")).toBe(125000);
    expect(parsePesos("₱ 1,250.5")).toBe(125050);
    expect(parsePesos("0")).toBe(0);
    expect(parsePesos("8.20")).toBe(820);
  });
  it("rejects anything that is not a plain amount", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1,25", "12.", ".5", "1e3", "5 0"]) expect(parsePesos(bad), bad).toBeNull();
  });
  it("round-trips through the text box format", () => {
    expect(pesosField(125050)).toBe("1250.50");
    expect(pesosField(99000)).toBe("990");
    expect(pesosField(5)).toBe("0.05");
  });
});

describe("Manila dates", () => {
  const now = new Date("2026-12-20T17:00:00Z"); // 2026-12-21 01:00 in Manila
  it("uses the Manila day", () => expect(manilaToday(now)).toBe("2026-12-21"));
  it("accepts today and the past, rejects the future and nonsense", () => {
    expect(parseManilaDate("2026-12-21", now).ok).toBe(true);
    expect(parseManilaDate("2026-12-01", now).ok).toBe(true);
    expect(parseManilaDate("2026-12-22", now)).toEqual({ ok: false, reason: "future" });
    expect(parseManilaDate("2026-02-31", now)).toEqual({ ok: false, reason: "invalid" });
    expect(parseManilaDate("soon", now)).toEqual({ ok: false, reason: "invalid" });
  });
});
