import { describe, expect, it } from "vitest";
import { visitorAddress } from "./visitor";

const headers = (h: Record<string, string>) => new Headers(h);

describe("visitorAddress", () => {
  it("prefers x-real-ip over a forwarded list a visitor could pad", () => {
    expect(visitorAddress(headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4, 203.0.113.7" }))).toBe("203.0.113.7");
  });

  it("falls back to the first forwarded address", () => {
    expect(visitorAddress(headers({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" }))).toBe("198.51.100.2");
  });

  it("says unknown when neither header is there", () => {
    expect(visitorAddress(headers({}))).toBe("unknown");
  });
});
