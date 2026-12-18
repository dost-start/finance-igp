import { describe, expect, it } from "vitest";
import { isBlocked, orderKey, recordFailure, visitorKey, type LimitStore } from "./rate-limit";

function memoryStore(): LimitStore & { counts: Map<string, number> } {
  const counts = new Map<string, number>();
  return {
    counts,
    async failures(key) {
      return counts.get(key) ?? 0;
    },
    async addFailure(key) {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return n;
    },
  };
}

describe("tracking rate limit", () => {
  const rules = [
    { key: "visitor:a", max: 3 },
    { key: "order:R13000001", max: 2 },
  ];

  it("lets a fresh visitor through", async () => {
    expect(await isBlocked(memoryStore(), rules)).toBe(false);
  });

  it("blocks once either counter reaches its limit", async () => {
    const store = memoryStore();
    await recordFailure(store, rules);
    expect(await isBlocked(store, rules)).toBe(false);
    await recordFailure(store, rules); // the order counter hits 2
    expect(await isBlocked(store, rules)).toBe(true);
  });

  it("blocks a visitor who keeps guessing different orders", async () => {
    const store = memoryStore();
    for (let i = 0; i < 3; i++) await recordFailure(store, [{ key: "visitor:a", max: 3 }, { key: `order:R1300000${i}`, max: 2 }]);
    expect(await isBlocked(store, [{ key: "visitor:a", max: 3 }, { key: "order:R13000009", max: 2 }])).toBe(true);
  });

  it("keys never contain the raw address", () => {
    expect(visitorKey("203.0.113.9")).not.toContain("203.0.113.9");
    expect(visitorKey("203.0.113.9")).toBe(visitorKey("203.0.113.9"));
    expect(visitorKey("203.0.113.9")).not.toBe(visitorKey("203.0.113.10"));
    expect(orderKey("R13000001")).toBe("order:R13000001");
  });
});

import { CHECKOUT_DEFAULT_MAX, CHECKOUT_DEFAULT_WINDOW_MINUTES, checkoutKey, checkoutLimit, recordHit } from "./rate-limit";
import { visitorAddress } from "./visitor";
import { UPLOAD_MAX, UPLOAD_WINDOW_SECONDS, uploadKey } from "./rate-limit";

describe("checkout order limit", () => {
  it("uses generous defaults, because students share a university network", () => {
    expect(checkoutLimit({})).toEqual({ max: CHECKOUT_DEFAULT_MAX, windowSeconds: CHECKOUT_DEFAULT_WINDOW_MINUTES * 60 });
  });
  it("can be changed with settings, and ignores bad values", () => {
    expect(checkoutLimit({ CHECKOUT_RATE_MAX: "50", CHECKOUT_RATE_WINDOW_MINUTES: "10" })).toEqual({ max: 50, windowSeconds: 600 });
    for (const bad of ["", "0", "-3", "abc", "1.5", "99999999"]) {
      expect(checkoutLimit({ CHECKOUT_RATE_MAX: bad, CHECKOUT_RATE_WINDOW_MINUTES: bad })).toEqual({ max: CHECKOUT_DEFAULT_MAX, windowSeconds: CHECKOUT_DEFAULT_WINDOW_MINUTES * 60 });
    }
    expect(checkoutLimit({ CHECKOUT_RATE_MAX: "10001" }).max).toBe(CHECKOUT_DEFAULT_MAX); // above the ceiling
  });
  it("blocks the visitor who has made the allowed number of orders, and nobody else", async () => {
    const store = memoryStore();
    const mine = [{ key: checkoutKey("203.0.113.9"), max: 3 }];
    const other = [{ key: checkoutKey("198.51.100.4"), max: 3 }];
    for (let i = 0; i < 2; i++) await recordHit(store, mine);
    expect(await isBlocked(store, mine)).toBe(false);
    await recordHit(store, mine);
    expect(await isBlocked(store, mine)).toBe(true);
    expect(await isBlocked(store, other)).toBe(false);
  });
  it("keeps checkout counters apart from tracking counters and never stores the raw address", () => {
    expect(checkoutKey("203.0.113.9")).toMatch(/^checkout:[0-9a-f]{32}$/);
    expect(checkoutKey("203.0.113.9")).not.toBe(visitorKey("203.0.113.9"));
    expect(checkoutKey("203.0.113.9")).not.toContain("203.0.113.9");
  });
});

describe("visitorAddress", () => {
  const headers = (h: Record<string, string>) => ({ get: (k: string) => h[k.toLowerCase()] ?? null });
  it("trusts the Vercel header, then the real address, then the last forwarded entry, else unknown", () => {
    expect(visitorAddress(headers({ "x-vercel-forwarded-for": "192.0.2.7", "x-real-ip": "198.51.100.4", "x-forwarded-for": "6.6.6.6" }))).toBe("192.0.2.7");
    expect(visitorAddress(headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(visitorAddress(headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(visitorAddress(headers({}))).toBe("unknown");
  });
});

describe("upload limit", () => {
  it("is separate from the checkout and tracking counters and never stores the address", () => {
    expect(uploadKey("203.0.113.9")).toMatch(/^upload:[0-9a-f]{32}$/);
    expect(uploadKey("203.0.113.9")).not.toBe(checkoutKey("203.0.113.9"));
    expect(uploadKey("203.0.113.9")).not.toBe(visitorKey("203.0.113.9"));
    expect(uploadKey("203.0.113.9")).not.toContain("203.0.113.9");
  });
  it("lets a shared university connection upload plenty of receipts before it stops", () => {
    expect(UPLOAD_MAX).toBeGreaterThanOrEqual(CHECKOUT_DEFAULT_MAX);
    expect(UPLOAD_WINDOW_SECONDS).toBe(900);
  });
  it("blocks a visitor at the limit and nobody else", async () => {
    const store = memoryStore();
    const mine = [{ key: uploadKey("203.0.113.9"), max: UPLOAD_MAX }];
    for (let i = 0; i < UPLOAD_MAX; i++) await recordHit(store, mine);
    expect(await isBlocked(store, mine, UPLOAD_WINDOW_SECONDS)).toBe(true);
    expect(await isBlocked(store, [{ key: uploadKey("198.51.100.4"), max: UPLOAD_MAX }], UPLOAD_WINDOW_SECONDS)).toBe(false);
  });
});

describe("countAndCheck", () => {
  it("lets exactly max requests through, even when they arrive together", async () => {
    const { countAndCheck } = await import("./rate-limit");
    const store = memoryStore();
    const rule = [{ key: "checkout:x", max: 3 }];
    const results = await Promise.all(Array.from({ length: 5 }, () => countAndCheck(store, rule, 60)));
    expect(results.filter((blocked) => !blocked)).toHaveLength(3);
    expect(results.filter((blocked) => blocked)).toHaveLength(2);
  });

  it("blocks when any one rule is over its limit", async () => {
    const { countAndCheck } = await import("./rate-limit");
    const store = memoryStore();
    store.counts.set("b", 5);
    expect(await countAndCheck(store, [{ key: "a", max: 10 }, { key: "b", max: 5 }], 60)).toBe(true);
  });
});
