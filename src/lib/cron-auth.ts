import "server-only";
import { timingSafeEqual } from "node:crypto";

// Vercel's scheduler sends the CRON_SECRET setting as a bearer token; without the right one a cron
// route does nothing.
export function cronAuthorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}
