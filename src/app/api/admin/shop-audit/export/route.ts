import { getDb, schema } from "@/db";
import { getAdmin } from "@/lib/admin";
import { formatAddress } from "@/lib/address";
import { toCsv } from "@/lib/order-filters";
import { yearLevelLabel } from "@/lib/year-level";
import { EXPORT_LIMIT, listPaidOrders } from "@/lib/order-list";
import { AUDIT_COLUMNS, auditQuery, parseAuditFilters, regionLabel, trackingLabel } from "@/lib/shop-audit";

// The Shop audit tab as a CSV: the same paid orders, filters and ten columns. It holds buyers' personal
// details, so only a signed-in active admin gets it, and each export is written to the audit log.
export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin) return new Response("Sign in required", { status: 401, headers: { "Cache-Control": "no-store" } });

  const filters = parseAuditFilters(Object.fromEntries(new URL(request.url).searchParams));
  const { rows } = await listPaidOrders(filters, null);
  const body = rows.map((r) => [r.orderId, r.buyer, r.email, regionLabel(r.addressRegion, r.regionCode), r.university, yearLevelLabel(r.yearLevel), formatAddress(r), r.items ?? "", (r.total / 100).toFixed(2), r.reference ?? "", trackingLabel(r.status)]);

  await getDb().insert(schema.auditLogs).values({
    adminId: admin.id,
    action: "orders.export",
    after: { view: "shop audit", filters: auditQuery({ ...filters, page: 1 }) || "(none)", rows: rows.length, truncated: rows.length >= EXPORT_LIMIT },
  });

  const stamp = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  return new Response(toCsv([[...AUDIT_COLUMNS], ...body]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="start-shop-audit-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
