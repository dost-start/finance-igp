// What happens to an outbox email after one try. Pure, so it can be tested without a database.
// Every status change queues its email in the outbox in the same transaction that saves the status;
// the email is tried straight away, and the daily cron (and the email log's retry button) tries again
// later for any that did not go out, without repeating the status change.

export const MAX_ATTEMPTS = 6;

// Minutes to wait before the next try, after the 1st, 2nd, ... failed try.
const RETRY_DELAYS_MINUTES = [5, 15, 60, 240, 720];

// Gmail's daily cap frees up as the 24-hour window moves; a try blocked by it is not the email's
// fault, so it does not use up one of the email's tries.
const BLOCKED_DELAY_MINUTES = 60;

// While one worker sends a row, others leave it alone for this long, so the cron and the immediate
// send after a status change never email the buyer twice.
export const CLAIM_MINUTES = 10;

export type OutboxState = "pending" | "sent" | "gave_up";

export type AfterTry = { state: OutboxState; attempts: number; nextAttemptAt: Date };

const minutes = (now: Date, m: number) => new Date(now.getTime() + m * 60_000);

export function afterTry(result: string, attemptsBefore: number, now: Date): AfterTry {
  if (result === "sent") return { state: "sent", attempts: attemptsBefore + 1, nextAttemptAt: now };
  if (result.startsWith("blocked")) return { state: "pending", attempts: attemptsBefore, nextAttemptAt: minutes(now, BLOCKED_DELAY_MINUTES) };
  const attempts = attemptsBefore + 1;
  if (attempts >= MAX_ATTEMPTS) return { state: "gave_up", attempts, nextAttemptAt: now };
  const delay = RETRY_DELAYS_MINUTES[Math.min(attempts - 1, RETRY_DELAYS_MINUTES.length - 1)];
  return { state: "pending", attempts, nextAttemptAt: minutes(now, delay) };
}

export const claimUntil = (now: Date): Date => minutes(now, CLAIM_MINUTES);

// The last_result a row carries while a sender has claimed it and is sending it.
export const SENDING = "sending";

export function outboxStateLabel(state: string, attempts: number): string {
  if (state === "sent") return "Sent";
  if (state === "gave_up") return `Gave up after ${attempts} tries`;
  return attempts === 0 ? "Waiting to send" : `Will try again (${attempts} ${attempts === 1 ? "try" : "tries"} so far)`;
}
