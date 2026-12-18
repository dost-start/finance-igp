import { cronAuthorised } from "@/lib/cron-auth";
import { deliverDue } from "@/lib/email/outbox";

// Tries again every queued email that did not go out (see lib/email/outbox.ts). Scheduled in
// vercel.json. Finance can also do this by hand from the email log.
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!process.env.CRON_SECRET) return Response.json({ ok: false, error: "not_configured" }, { status: 503, headers });
  if (!cronAuthorised(request)) return Response.json({ ok: false, error: "unauthorized" }, { status: 401, headers });
  const counts = await deliverDue();
  return Response.json({ ok: true, ...counts }, { headers });
}
