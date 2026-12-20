import { formatLaunch } from "./launch";
import { formatPeso } from "./money";
import { STATUS_LABEL } from "./status";
import type { OrderStatus } from "@/db/schema";

// The audit log screen (PRD FR06.06): who changed what, and when. Every admin write already leaves
// a row with a short action code; this turns the code and its before/after into plain words.
export const AUDIT_ACTIONS = ["payment.confirm", "payment.reject", "payment.found", "status.change", "status.correction", "receipt.replace", "fulfillment.edit", "fulfillment.batch", "orders.export", "product.update", "product.create", "store.lock", "store.unlock", "launch.update", "backup.run"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_LABEL: Record<AuditAction, string> = {
  "payment.confirm": "Confirmed a payment",
  "payment.reject": "Rejected a payment",
  "payment.found": "Recorded money found after canceling",
  "status.change": "Changed an order's status",
  "status.correction": "Corrected an order's status",
  "receipt.replace": "Added a corrected receipt",
  "fulfillment.edit": "Fixed production or shipping details",
  "fulfillment.batch": "Set a production batch",
  "orders.export": "Exported orders to CSV",
  "product.update": "Edited a product",
  "product.create": "Added a product",
  "store.lock": "Closed the store",
  "store.unlock": "Reopened the store",
  "launch.update": "Changed the launch date",
  "backup.run": "Ran a backup by hand",
};

export const isAuditAction = (a: string): a is AuditAction => (AUDIT_ACTIONS as readonly string[]).includes(a);
export const auditLabel = (action: string): string => (isAuditAction(action) ? AUDIT_LABEL[action] : action);

type Json = Record<string, unknown> | null | undefined;
const statusOf = (v: Json): string | null => {
  const s = v && typeof v === "object" ? (v as Record<string, unknown>).status : null;
  return typeof s === "string" ? (STATUS_LABEL[s as OrderStatus] ?? s) : null;
};
const text = (v: Json, key: string): string | null => {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>)[key] : null;
  return typeof x === "string" && x.trim() ? x.trim() : null;
};

// One short sentence of detail for the row, or an empty string.
export function describeAudit(action: string, before: Json, after: Json): string {
  switch (action) {
    case "status.change":
    case "status.correction": {
      const from = statusOf(before);
      const to = statusOf(after);
      const why = text(after, action === "status.correction" ? "reason" : "note");
      const move = from && to ? `${from} to ${to}` : (to ?? "");
      return [move, why ? `${action === "status.correction" ? "reason" : "note"}: ${why}` : ""].filter(Boolean).join(", ");
    }
    case "receipt.replace": {
      const ref = text(after, "reference");
      return ref ? `Payment Rejected to Pending Payment, new reference ${ref}` : "Payment Rejected to Pending Payment";
    }
    case "payment.confirm":
      return "Pending Payment to Payment Confirmed";
    case "payment.reject": {
      const why = text(after, "reason");
      return why ? `Reason: ${why}` : "";
    }
    case "payment.found": {
      const centavos = after && typeof after === "object" ? (after as Record<string, unknown>).amountReceivedCentavos : null;
      return typeof centavos === "number" ? `${formatPeso(centavos)} received, was none` : "";
    }
    case "orders.export": {
      const rows = after && typeof after === "object" ? (after as Record<string, unknown>).rows : null;
      const filters = text(after, "filters");
      return `${typeof rows === "number" ? `${rows} orders` : "orders"}${filters && filters !== "(none)" ? `, filters ${filters}` : ", no filters"}`;
    }
    case "product.update": {
      const name = text(after, "name") ?? text(before, "name");
      const changed = after && typeof after === "object" && Array.isArray((after as Record<string, unknown>).changed) ? ((after as Record<string, unknown>).changed as unknown[]).filter((c): c is string => typeof c === "string") : [];
      return [name, changed.length ? `changed ${changed.join(", ")}` : ""].filter(Boolean).join(": ");
    }
    case "product.create": {
      const name = text(after, "name");
      return name ? `${name} (not on sale until switched on)` : "";
    }
    case "launch.update": {
      const from = text(before, "launchAt");
      const to = text(after, "launchAt");
      return from && to ? `From ${formatLaunch(from)} to ${formatLaunch(to)}` : "";
    }
    case "backup.run": {
      const file = text(after, "file");
      return file ?? "";
    }
    case "store.lock":
      return "No new orders or payments until it is reopened";
    case "store.unlock":
      return "Orders and payments are open again";
    default:
      return "";
  }
}

// One before-and-after pair for the audit screen ("Price: ₱450 → ₱500"). describeAudit stays the short sentence;
// this lists the values themselves, only where the sentence does not already say them.
export type AuditChange = { label: string; from: string; to: string };

const obj = (v: Json): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const sizesText = (v: unknown): string => {
  if (!Array.isArray(v) || v.length === 0) return "none";
  return v
    .map((s) => (s && typeof s === "object" && typeof (s as { size?: unknown }).size === "string" ? `${(s as { size: string }).size}${(s as { available?: unknown }).available === false ? " (sold out)" : ""}` : ""))
    .filter(Boolean)
    .join(", ");
};
const photoCount = (v: unknown): string => (Array.isArray(v) ? `${v.length} ${v.length === 1 ? "photo" : "photos"}` : "none");

export function auditChanges(action: string, before: Json, after: Json): AuditChange[] {
  const b = obj(before);
  const a = obj(after);
  const out: AuditChange[] = [];
  if (action === "product.update") {
    if (typeof b.name === "string" && typeof a.name === "string" && b.name !== a.name) out.push({ label: "Name", from: b.name, to: a.name });
    if (typeof b.priceCentavos === "number" && typeof a.priceCentavos === "number" && b.priceCentavos !== a.priceCentavos) out.push({ label: "Price", from: formatPeso(b.priceCentavos), to: formatPeso(a.priceCentavos) });
    if (typeof b.active === "boolean" && typeof a.active === "boolean" && b.active !== a.active) out.push({ label: "On sale", from: b.active ? "Yes" : "No", to: a.active ? "Yes" : "No" });
    if (b.sizes !== undefined && a.sizes !== undefined && sizesText(b.sizes) !== sizesText(a.sizes)) out.push({ label: "Sizes", from: sizesText(b.sizes), to: sizesText(a.sizes) });
    const urls = (v: unknown) => (Array.isArray(v) ? v.map((i) => (i && typeof i === "object" ? (i as { url?: unknown }).url : null)) : null);
    if (urls(b.images) && urls(a.images) && JSON.stringify(urls(b.images)) !== JSON.stringify(urls(a.images))) out.push({ label: "Photos", from: photoCount(b.images), to: photoCount(a.images) });
  } else if (action === "fulfillment.edit" || action === "fulfillment.batch") {
    for (const [key, label] of [["productionBatch", "Production batch"], ["courier", "Courier"], ["trackingNumber", "Tracking number"], ["trackingLink", "Tracking link"]] as const) {
      if ((b[key] ?? null) !== (a[key] ?? null)) out.push({ label, from: text(b, key) ?? "none", to: text(a, key) ?? "none" });
    }
  } else if (action === "store.lock" || action === "store.unlock") {
    if (typeof b.locked === "boolean" && typeof a.locked === "boolean") out.push({ label: "Store", from: b.locked ? "Locked" : "Open", to: a.locked ? "Locked" : "Open" });
  }
  return out;
}
