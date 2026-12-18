import type { OrderStatus } from "@/db/schema";
import { OCR_FILTERS, type OcrFilterKey } from "./order-filters";
import { psgc } from "./psgc";
import { REGIONS } from "./regions";

// The Shop audit tab (Dec 11 re-calibration with finance): paid orders only, read-only, ten columns in the
// agreed order, its own filters and a CSV of the same view. Filters live in the address like the order list's.

// Paid means the payment was confirmed; canceled and refunded orders are left out. Tracking status uses the
// three words finance asked for.
export const TRACKING = [
  { key: "paid", label: "Paid", statuses: ["payment_confirmation", "in_production"] },
  { key: "on_the_way", label: "On the way", statuses: ["out_for_shipping"] },
  { key: "arrived", label: "Arrived", statuses: ["received_successfully"] },
] as const satisfies readonly { key: string; label: string; statuses: readonly OrderStatus[] }[];
export type TrackingKey = (typeof TRACKING)[number]["key"];

export const PAID_STATUSES: readonly OrderStatus[] = TRACKING.flatMap((t) => t.statuses);

export const trackingLabel = (s: OrderStatus): string => TRACKING.find((t) => (t.statuses as readonly OrderStatus[]).includes(s))?.label ?? "";

export const AUDIT_COLUMNS = ["Order ID", "Buyer", "Email", "Region", "University", "Year Level", "Home Address", "Items + Quantity", "Total", "Reference Number", "Tracking Status"] as const;

export type ShopAuditFilters = {
  tracking?: TrackingKey;
  region?: string; // two-digit region code, as in the Order ID
  product?: string;
  ocr?: OcrFilterKey;
  duplicate?: boolean;
  q?: string;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Everything from the address is untrusted: unknown values are dropped, never passed to the database.
export function parseAuditFilters(params: Params): ShopAuditFilters {
  const tracking = one(params.tracking);
  const region = one(params.region);
  const product = one(params.product);
  const ocr = one(params.ocr);
  const q = one(params.q)?.trim().slice(0, 80);
  const page = Number.parseInt(one(params.page) ?? "1", 10);
  return {
    tracking: TRACKING.some((t) => t.key === tracking) ? (tracking as TrackingKey) : undefined,
    region: REGIONS.some((r) => r.code === region) ? region : undefined,
    product: product && UUID.test(product) ? product.toLowerCase() : undefined,
    ocr: OCR_FILTERS.some((o) => o.key === ocr) ? (ocr as OcrFilterKey) : undefined,
    duplicate: one(params.duplicate) === "1" ? true : undefined,
    q: q ? q : undefined,
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, 400) : 1,
  };
}

export function auditQuery(f: ShopAuditFilters, extra: { page?: number } = {}): string {
  const p = new URLSearchParams();
  if (f.tracking) p.set("tracking", f.tracking);
  if (f.region) p.set("region", f.region);
  if (f.product) p.set("product", f.product);
  if (f.ocr) p.set("ocr", f.ocr);
  if (f.duplicate) p.set("duplicate", "1");
  if (f.q) p.set("q", f.q);
  const page = extra.page ?? f.page;
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const hasAuditFilters = (f: ShopAuditFilters): boolean => Boolean(f.tracking || f.region || f.product || f.ocr || f.duplicate || f.q);

// The Region column: the region picked in the delivery address; older orders fall back to the region in their
// Order ID (picked for the university before the address form).
// Region names as PSA writes them (the names saved with each order), so the filter and the column match.
// Older orders, saved before the address list, fall back to the same PSA name for their region code.
export const REGION_OPTIONS = REGIONS.map((r) => ({ value: r.code, label: psgc.regions().find((p) => p.code.startsWith(r.code))?.name ?? r.name }));

export const regionLabel = (addressRegion: string | null, regionCode: string): string =>
  addressRegion ?? REGION_OPTIONS.find((r) => r.value === regionCode)?.label ?? regionCode;
