import { describe, expect, it } from "vitest";
import { MAX_ATTEMPTS, afterTry, claimUntil, outboxStateLabel } from "./outbox-policy";

const now = new Date("2027-01-10T02:00:00Z");
const mins = (d: Date) => (d.getTime() - now.getTime()) / 60_000;

describe("afterTry", () => {
  it("marks a sent email as sent", () => {
    expect(afterTry("sent", 0, now)).toEqual({ state: "sent", attempts: 1, nextAttemptAt: now });
  });

  it("waits longer after each failed try", () => {
    const first = afterTry("failed: ETIMEDOUT", 0, now);
    const second = afterTry("failed: ETIMEDOUT", 1, now);
    expect(first.state).toBe("pending");
    expect(first.attempts).toBe(1);
    expect(mins(first.nextAttemptAt)).toBe(5);
    expect(mins(second.nextAttemptAt)).toBe(15);
  });

  it("gives up after the last try", () => {
    expect(afterTry("failed: EAUTH", MAX_ATTEMPTS - 1, now)).toMatchObject({ state: "gave_up", attempts: MAX_ATTEMPTS });
  });

  it("does not count a try blocked by the daily limit", () => {
    const r = afterTry("blocked: daily limit reached", 3, now);
    expect(r).toMatchObject({ state: "pending", attempts: 3 });
    expect(mins(r.nextAttemptAt)).toBe(60);
  });

  it("counts a try skipped because email is not set up", () => {
    expect(afterTry("skipped: SMTP is not configured", 0, now)).toMatchObject({ state: "pending", attempts: 1 });
  });
});

describe("claimUntil", () => {
  it("holds a row for ten minutes", () => {
    expect(mins(claimUntil(now))).toBe(10);
  });
});

describe("outboxStateLabel", () => {
  it("describes each state", () => {
    expect(outboxStateLabel("sent", 1)).toBe("Sent");
    expect(outboxStateLabel("pending", 0)).toBe("Waiting to send");
    expect(outboxStateLabel("pending", 1)).toBe("Will try again (1 try so far)");
    expect(outboxStateLabel("gave_up", 6)).toBe("Gave up after 6 tries");
  });
});
