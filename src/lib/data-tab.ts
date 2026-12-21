// The admin Data tab (alignment meeting, Dec 18): how many paid orders came in, per product, per region and per
// year level, for one week of a month (weeks 1-5) or a custom date range, with a daily trend line. Pure functions
// here so they can be tested; src/lib/data-query.ts reads the rows and src/app/admin/data/page.tsx draws them.
//
// Rules: paid orders only (the Shop audit tab's paid statuses, so canceled and refunded orders never count), and
// every day is a Manila day (UTC+8, no daylight saving), counted by the date the buyer placed the order.

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_RANGE_DAYS = 370;

export type DataFilters = {
  month: string; // YYYY-MM
  week: number | null; // 1-5, or null for the whole month
  from: string | null; // YYYY-MM-DD, custom range (both ends inclusive); overrides month and week
  to: string | null;
};

export type DataRange = { start: Date; end: Date; days: string[]; label: string; custom: boolean };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// The Manila calendar date (YYYY-MM-DD) of a moment.
export function manilaDate(d: Date): string {
  return new Date(d.getTime() + MANILA_OFFSET_MS).toISOString().slice(0, 10);
}

// The moment a Manila calendar day starts.
export function manilaDayStart(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - MANILA_OFFSET_MS);
}

const validDate = (s: string | undefined): s is string => !!s && DATE.test(s) && manilaDate(manilaDayStart(s)) === s;
const daysInMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

export function parseDataFilters(params: Params, now = new Date()): DataFilters {
  const monthIn = one(params.month);
  const today = manilaDate(now);
  const month = monthIn && MONTH.test(monthIn) ? monthIn : today.slice(0, 7);
  // A bare /admin/data opens on this week, one point per day; picking "Whole month" sends week= and shows the month.
  const bare = [params.month, params.week, params.from, params.to].every((v) => v === undefined);
  const weekNum = bare ? Math.min(5, Math.floor((Number(today.slice(8, 10)) - 1) / 7) + 1) : Number(one(params.week));
  // Week 5 needs a 29th: February in a non-leap year has none, so it shows the whole month instead.
  const week = Number.isInteger(weekNum) && weekNum >= 1 && weekNum <= 5 && (weekNum - 1) * 7 < daysInMonth(month) ? weekNum : null;
  let from = one(params.from);
  let to = one(params.to);
  if (!validDate(from) || !validDate(to)) return { month, week, from: null, to: null };
  if (from > to) [from, to] = [to, from];
  return { month, week, from, to };
}

// Week N of a month is days 7N-6 to 7N, and week 5 runs from the 29th to the month's last day. February in a
// non-leap year has no week 5; parseDataFilters never asks for it.
export function weekBounds(month: string, week: number): { first: string; last: string } {
  const last = daysInMonth(month);
  const firstDay = Math.min((week - 1) * 7 + 1, last);
  const lastDay = week === 5 ? last : Math.min(week * 7, last);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { first: `${month}-${pad(firstDay)}`, last: `${month}-${pad(lastDay)}` };
}

// The week (or, for a whole-month view, the month) before or after the one on show, for the arrows beside the
// chart. Weeks roll over into the next or previous month; February in a non-leap year has no week 5. A custom
// range has no neighbour, so it returns null.
export function shiftPeriod(f: DataFilters, dir: -1 | 1): DataFilters | null {
  if (f.from && f.to) return null;
  const [y, m] = f.month.split("-").map(Number);
  const monthAt = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };
  const lastWeek = (month: string) => (daysInMonth(month) >= 29 ? 5 : 4);
  if (!f.week) return { month: monthAt(dir), week: null, from: null, to: null };
  let week = f.week + dir;
  let month = f.month;
  if (week < 1) {
    month = monthAt(-1);
    week = lastWeek(month);
  } else if (week > lastWeek(f.month)) {
    month = monthAt(1);
    week = 1;
  }
  return { month, week, from: null, to: null };
}

function monthName(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-PH", { month: "long", year: "numeric", timeZone: "UTC" });
}

function shortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

// The period the filters ask for, as moments (end exclusive) and as the list of Manila days in it.
export function dataRange(f: DataFilters): DataRange {
  let first: string;
  let last: string;
  let label: string;
  const custom = !!(f.from && f.to);
  if (custom) {
    first = f.from as string;
    last = f.to as string;
    label = first === last ? shortDate(first) : `${shortDate(first)} to ${shortDate(last)}`;
  } else if (f.week) {
    ({ first, last } = weekBounds(f.month, f.week));
    // Short, like "Dec 15 – 21, 2026".
    const [y, m] = f.month.split("-").map(Number);
    const mon = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-PH", { month: "short", timeZone: "UTC" });
    const a = Number(first.slice(8, 10));
    const b = Number(last.slice(8, 10));
    label = `${mon} ${a === b ? a : `${a} – ${b}`}, ${y}`;
  } else {
    first = `${f.month}-01`;
    last = `${f.month}-${String(daysInMonth(f.month)).padStart(2, "0")}`;
    label = monthName(f.month);
  }
  const start = manilaDayStart(first);
  let end = new Date(manilaDayStart(last).getTime() + DAY_MS);
  if ((end.getTime() - start.getTime()) / DAY_MS > MAX_RANGE_DAYS) {
    end = new Date(start.getTime() + MAX_RANGE_DAYS * DAY_MS);
    label += ` (first ${MAX_RANGE_DAYS} days)`;
  }
  const days: string[] = [];
  for (let t = start.getTime(); t < end.getTime(); t += DAY_MS) days.push(manilaDate(new Date(t)));
  return { start, end, days, label, custom };
}

export type DataOrder = { id: string; createdAt: Date; totalCentavos: number; region: string; yearLevel: string };
export type DataItem = { orderUuid: string; product: string; quantity: number; unitPriceCentavos: number };
export type Bar = { label: string; orders: number; pieces: number; centavos: number };

export type DataSummary = {
  orders: number;
  pieces: number;
  centavos: number;
  byProduct: Bar[];
  byRegion: Bar[];
  byYearLevel: Bar[];
  daily: { date: string; orders: number }[];
};

function tally(map: Map<string, Bar>, label: string, add: Omit<Bar, "label">) {
  const bar = map.get(label) ?? { label, orders: 0, pieces: 0, centavos: 0 };
  bar.orders += add.orders;
  bar.pieces += add.pieces;
  bar.centavos += add.centavos;
  map.set(label, bar);
}

const sorted = (map: Map<string, Bar>, key: "orders" | "pieces") => [...map.values()].sort((a, b) => b[key] - a[key] || b.centavos - a.centavos || a.label.localeCompare(b.label));

// Adds up the paid orders and their items that fall in the range. A product's "orders" is the number of orders
// that include it; its pieces and peso amount come from its own lines.
export function summarize(orders: DataOrder[], items: DataItem[], range: DataRange): DataSummary {
  const inRange = orders.filter((o) => o.createdAt >= range.start && o.createdAt < range.end);
  const ids = new Set(inRange.map((o) => o.id));
  const piecesOf = new Map<string, number>();
  const products = new Map<string, Bar>();
  const seen = new Set<string>();
  for (const i of items) {
    if (!ids.has(i.orderUuid)) continue;
    piecesOf.set(i.orderUuid, (piecesOf.get(i.orderUuid) ?? 0) + i.quantity);
    const first = !seen.has(`${i.orderUuid}|${i.product}`);
    seen.add(`${i.orderUuid}|${i.product}`);
    tally(products, i.product, { orders: first ? 1 : 0, pieces: i.quantity, centavos: i.quantity * i.unitPriceCentavos });
  }
  const regions = new Map<string, Bar>();
  const years = new Map<string, Bar>();
  const perDay = new Map(range.days.map((d) => [d, 0]));
  for (const o of inRange) {
    const add = { orders: 1, pieces: piecesOf.get(o.id) ?? 0, centavos: o.totalCentavos };
    tally(regions, o.region || "Unknown", add);
    tally(years, o.yearLevel || "Not asked (older orders)", add);
    const day = manilaDate(o.createdAt);
    if (perDay.has(day)) perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  return {
    orders: inRange.length,
    pieces: [...piecesOf.values()].reduce((a, b) => a + b, 0),
    centavos: inRange.reduce((a, o) => a + o.totalCentavos, 0),
    byProduct: sorted(products, "pieces"),
    byRegion: sorted(regions, "orders"),
    byYearLevel: sorted(years, "orders"),
    daily: [...perDay].map(([date, n]) => ({ date, orders: n })),
  };
}

// The query string for a set of filters, for links and the form's defaults.
export function dataQuery(f: DataFilters): string {
  const p = new URLSearchParams();
  if (f.from && f.to) {
    p.set("from", f.from);
    p.set("to", f.to);
  } else {
    p.set("month", f.month);
    if (f.week) p.set("week", String(f.week));
  }
  return `?${p.toString()}`;
}
