// Prices and totals are integer centavos everywhere. Only the display layer shows pesos.
export function formatPeso(centavos: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: centavos % 100 === 0 ? 0 : 2,
  }).format(centavos / 100);
}

export function lineTotal(unitPriceCentavos: number, quantity: number): number {
  if (!Number.isInteger(unitPriceCentavos) || !Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Invalid price or quantity");
  }
  return unitPriceCentavos * quantity;
}

// Pesos typed by finance ("1,250", "₱1250.50") to integer centavos, by string arithmetic so there is no
// floating point drift ("19.99" is exactly 1999). Null for anything that is not a plain amount: negatives,
// more than two decimals, letters, empty.
export function parsePesos(input: string): number | null {
  const t = input.trim().replace(/^(?:₱|PHP|P)\s*/i, "");
  const m = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const pesos = Number(m[1].replace(/,/g, ""));
  const cents = Number((m[2] ?? "").padEnd(2, "0") || "0");
  const total = pesos * 100 + cents;
  return Number.isSafeInteger(total) && total <= 2_000_000_000 ? total : null;
}

// Centavos back to the plain "1250.50" a text box can hold (no symbol, no thousands comma).
export function pesosField(centavos: number): string {
  const whole = Math.floor(centavos / 100);
  const cents = centavos % 100;
  return cents === 0 ? String(whole) : `${whole}.${String(cents).padStart(2, "0")}`;
}

// Today in Manila as YYYY-MM-DD, and the check that a date typed by finance is not later than that.
export function manilaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function parseManilaDate(input: string, now: Date = new Date()): { ok: true; date: Date } | { ok: false; reason: "invalid" | "future" } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return { ok: false, reason: "invalid" };
  const date = new Date(`${input}T00:00:00+08:00`);
  if (Number.isNaN(date.getTime())) return { ok: false, reason: "invalid" };
  // Reject dates the calendar rolled over (2026-02-31).
  const back = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  if (back !== input) return { ok: false, reason: "invalid" };
  if (input > manilaToday(now)) return { ok: false, reason: "future" };
  return { ok: true, date };
}
