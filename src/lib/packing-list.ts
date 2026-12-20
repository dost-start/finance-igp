import type { OrderStatus } from "@/db/schema";

// Packing list filters, read from the address. Anything unexpected falls back to the default.
export const PACKING_STATUS_CHOICES = [
  { key: "both", label: "Payment Confirmed and In Production", statuses: ["payment_confirmation", "in_production"] },
  { key: "payment_confirmation", label: "Payment Confirmed only", statuses: ["payment_confirmation"] },
  { key: "in_production", label: "In Production only", statuses: ["in_production"] },
] as const satisfies readonly { key: string; label: string; statuses: readonly OrderStatus[] }[];

export type PackingFilters = { status: (typeof PACKING_STATUS_CHOICES)[number]["key"]; batch: string | null };

const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

export function parsePackingFilters(sp: Record<string, string | string[] | undefined>): PackingFilters {
  const s = first(sp.status);
  const status = PACKING_STATUS_CHOICES.find((c) => c.key === s)?.key ?? "both";
  const raw = (first(sp.batch) ?? "").replace(/\s+/g, " ").trim();
  const batch = raw && raw.length <= 60 && !/[\u0000-\u001f]/.test(raw) ? raw : null;
  return { status, batch };
}

export const packingStatuses = (f: PackingFilters): OrderStatus[] => [...(PACKING_STATUS_CHOICES.find((c) => c.key === f.status)?.statuses ?? [])];

export const PACKING_LIMIT = 300;

export type PackingLine = { code: string | null; name: string; size: string; quantity: number; selection?: string[] | null };
export type TotalRow = { code: string | null; name: string; size: string; quantity: number };

const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
const sizeRank = (size: string): number => (SIZES.indexOf(size) + 1) || SIZES.length + 1;

// What the supplier needs: how many of each product and size across every listed order.
export function packingTotals(orders: readonly { items: readonly PackingLine[] }[]): TotalRow[] {
  const map = new Map<string, TotalRow>();
  for (const o of orders)
    for (const i of o.items) {
      const key = `${i.code ?? ""}|${i.name}|${i.size}`;
      const row = map.get(key);
      if (row) row.quantity += i.quantity;
      else map.set(key, { code: i.code, name: i.name, size: i.size, quantity: i.quantity });
    }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name) || sizeRank(a.size) - sizeRank(b.size) || a.size.localeCompare(b.size));
}
