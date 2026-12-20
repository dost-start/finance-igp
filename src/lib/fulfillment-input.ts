import type { OrderStatus } from "@/db/schema";
import { COURIERS } from "@/lib/order-details";
import type { OrderDetails } from "@/lib/order-details";
import { cleanNote } from "@/lib/email/templates/shared";

// Reading and checking what finance typed into the fulfillment forms (single order and bulk). No database here.
export type Courier = (typeof COURIERS)[number];
export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

// Records can be fixed from production onward, never on a canceled or refunded order.
export const RECORD_STATUSES: readonly OrderStatus[] = ["in_production", "out_for_shipping", "received_successfully"];
export const SHIPPED_STATUSES: readonly OrderStatus[] = ["out_for_shipping", "received_successfully"];
// The bulk form's extra choice: set a batch on In Production orders without moving them.
export const BULK_SET_BATCH = "set_batch";

const BATCH_MAX = 60;
const NUMBER_MAX = 80;
const LINK_MAX = 500;
const DELIVERY_NOTE_MAX = 300;

const oneLine = (raw: unknown, max: number): string => String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Today's date in Manila as YYYY-MM-DD.
export function manilaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// "2026-12-20" becomes that day at midnight Manila time. Not in the future (Manila time), not a made-up date.
export function parseDeliveryDate(raw: unknown, now: Date = new Date()): Parsed<Date> {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: false, message: "Add the delivery date." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return { ok: false, message: "Enter the delivery date as day, month and year." };
  const date = new Date(`${text}T00:00:00+08:00`);
  if (Number.isNaN(date.getTime()) || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(date) !== text) return { ok: false, message: "That delivery date does not exist." };
  if (text > manilaToday(now)) return { ok: false, message: "The delivery date cannot be in the future." };
  return { ok: true, value: date };
}

export function parseBatch(raw: unknown): string | null {
  return oneLine(raw, BATCH_MAX) || null;
}

export function parseCourier(raw: unknown): Parsed<Courier> {
  const c = String(raw ?? "");
  return (COURIERS as readonly string[]).includes(c) ? { ok: true, value: c as Courier } : { ok: false, message: "Choose the courier." };
}

export function parseTrackingNumber(raw: unknown): Parsed<string> {
  const n = oneLine(raw, NUMBER_MAX + 1);
  if (!n) return { ok: false, message: "Add the tracking number." };
  if (n.length > NUMBER_MAX) return { ok: false, message: `The tracking number is too long (most ${NUMBER_MAX} characters).` };
  return { ok: true, value: n };
}

// Empty is fine (no link). Otherwise https only, one valid address.
export function parseTrackingLink(raw: unknown): Parsed<string | null> {
  const t = String(raw ?? "").trim();
  if (!t) return { ok: true, value: null };
  const bad: Parsed<string | null> = { ok: false, message: "The tracking link must start with https://" };
  if (t.length > LINK_MAX || !/^https:\/\/\S+$/.test(t)) return bad;
  try {
    return new URL(t).protocol === "https:" ? { ok: true, value: t } : bad;
  } catch {
    return bad;
  }
}

export type StepInput = { details: OrderDetails; note: string | null };

// The three single-order forms. Returns what changeStatus needs, or the message to show beside the form.
export function parseStepForm(to: string, form: FormData, now: Date = new Date()): Parsed<StepInput> {
  const note = cleanNote(String(form.get("note") ?? ""));
  if (to === "in_production") {
    const batch = parseBatch(form.get("productionBatch"));
    return { ok: true, value: { details: batch ? { productionBatch: batch } : {}, note } };
  }
  if (to === "out_for_shipping") {
    const courier = parseCourier(form.get("courier"));
    if (!courier.ok) return courier;
    const number = parseTrackingNumber(form.get("trackingNumber"));
    if (!number.ok) return number;
    const link = parseTrackingLink(form.get("trackingLink"));
    if (!link.ok) return link;
    return { ok: true, value: { details: { courier: courier.value, trackingNumber: number.value, trackingLink: link.value }, note } };
  }
  if (to === "received_successfully") {
    const deliveryNote = oneLine(form.get("deliveryNote"), DELIVERY_NOTE_MAX);
    if (!deliveryNote) return { ok: false, message: "Add a note on how delivery was confirmed." };
    const date = parseDeliveryDate(form.get("deliveredAt"), now);
    if (!date.ok) return date;
    return { ok: true, value: { details: { deliveryNote, deliveredAt: date.value }, note } };
  }
  return { ok: false, message: "That step is not available here." };
}

// Fixing a typo after the fact. Only fields that apply to the order's status are read.
export type RecordsEdit = { productionBatch: string | null; courier?: Courier; trackingNumber?: string; trackingLink?: string | null };
export function parseRecordsEdit(shipped: boolean, form: FormData): Parsed<RecordsEdit> {
  const edit: RecordsEdit = { productionBatch: parseBatch(form.get("productionBatch")) };
  if (shipped) {
    const courier = parseCourier(form.get("courier"));
    if (!courier.ok) return courier;
    const number = parseTrackingNumber(form.get("trackingNumber"));
    if (!number.ok) return number;
    const link = parseTrackingLink(form.get("trackingLink"));
    if (!link.ok) return link;
    edit.courier = courier.value;
    edit.trackingNumber = number.value;
    edit.trackingLink = link.value;
  }
  return { ok: true, value: edit };
}

// Bulk shipping: one field per ticked order, named `tracking:<order uuid>`. Returns a number (or "" when
// left empty) for each selected id, in the order given.
export const trackingFieldName = (id: string): string => `tracking:${id}`;
export function parseBulkTracking(form: FormData, ids: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const id of ids) out.set(id, oneLine(form.get(trackingFieldName(id)), NUMBER_MAX + 1).slice(0, NUMBER_MAX));
  return out;
}
