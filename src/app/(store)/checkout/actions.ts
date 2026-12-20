"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { FIELD_NAMES, checkoutSchema, sameOrder } from "@/lib/checkout";
import { lineTotal } from "@/lib/money";
import { formatOrderId } from "@/lib/order-id";
import { lastFour, normalizePhone } from "@/lib/phone";
import { psgc } from "@/lib/psgc";
import { isRegionCode } from "@/lib/regions";
import { headers } from "next/headers";
import { checkoutKey, checkoutLimit, countAndCheck } from "@/lib/rate-limit";
import { isStoreLocked } from "@/lib/store";
import { dbLimitStore } from "@/lib/track";
import { visitorAddress } from "@/lib/visitor";
import { STORE_CLOSED_MESSAGE } from "@/lib/store-lock";
import { SINGLE_STICKERS_ON_SALE, SINGLE_STICKER_NOTICE, STICKER_PACK_TYPE, STICKER_TYPE, isStickerCode, normalizeSelection, selectionProblem } from "@/lib/sticker-pack";

export type CheckoutState =
  | { ok: true; orderUuid: string }
  | { ok: false; message?: string; errors?: Partial<Record<(typeof FIELD_NAMES)[number], string>>; values?: Record<string, string> };

const TEXT_FIELDS = ["name", "university", "universityAddress", "yearLevel", "addrRegion", "addrProvince", "addrCity", "addrBarangay", "addrStreet", "addrPostal", "homeLandmark", "contactNumber", "email", "emailConfirm"] as const;

const fail = (message: string, values?: Record<string, string>): CheckoutState => ({ ok: false, message, values });

export async function createOrder(_prev: CheckoutState | null, formData: FormData): Promise<CheckoutState> {
  const values: Record<string, string> = {};
  for (const f of TEXT_FIELDS) values[f] = String(formData.get(f) ?? "");
  values.consent = formData.get("consent") === "on" ? "on" : "";

  // The store lock is checked here, against the database, every time: no order is created while it is closed.
  if (await isStoreLocked()) return fail(STORE_CLOSED_MESSAGE, values);

  let items: unknown = [];
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return fail("We could not read your cart. Please go back to the cart and try again.", values);
  }

  const parsed = checkoutSchema.safeParse({
    ...values,
    consent: String(formData.get("consent") ?? ""),
    idempotencyKey: String(formData.get("idempotencyKey") ?? ""),
    website: String(formData.get("website") ?? ""),
    items,
  });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0]);
      if ((FIELD_NAMES as readonly string[]).includes(key) && !errors[key]) errors[key] = issue.message;
    }
    if (Object.keys(errors).length === 0) return fail("Please check your cart and the form, then try again.", values);
    return { ok: false, errors, values };
  }
  const input = parsed.data;

  // The address dropdowns: real PSGC codes, each inside the one above. The region also starts the Order ID.
  if (!psgc.loaded) return fail("The address list is not available right now. Please try again in a few minutes.", values);
  const resolved = psgc.resolve({ region: input.addrRegion, province: input.addrProvince, city: input.addrCity, barangay: input.addrBarangay });
  if (!resolved.ok) return { ok: false, errors: { [resolved.error.field]: resolved.error.message }, values };
  const address = resolved.address;
  const regionCode = address.region.code.slice(0, 2);
  if (!isRegionCode(regionCode)) return { ok: false, errors: { addrRegion: "Choose your region" }, values };
  const db = getDb();

  // Double tap or retry: the same checkout page load always maps to the same order, but only when it is
  // the same order (same email and cart). A reused key with different details is refused rather than
  // handing back someone else's order. This runs before the cart is priced again, so a price or stock
  // change since the first try still returns the order that was saved.
  async function savedOrder(): Promise<{ id: string } | "other" | null> {
    const [existing] = await db.select({ id: schema.orders.id, email: schema.orders.email }).from(schema.orders).where(eq(schema.orders.idempotencyKey, input.idempotencyKey)).limit(1);
    if (!existing) return null;
    const items = await db
      .select({ productId: schema.orderItems.productId, size: schema.orderItems.size, quantity: schema.orderItems.quantity, selection: schema.orderItems.selection })
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderUuid, existing.id));
    return sameOrder({ email: existing.email, items }, input.email, input.items) ? { id: existing.id } : "other";
  }

  try {
    const saved = await savedOrder();
    if (saved === "other") return fail("This checkout page was already used for another order. Please reload the page and try again.", values);
    if (saved) return { ok: true, orderUuid: saved.id };

    // The server is the price authority: look every item up and recompute the total.
    const ids = [...new Set(input.items.map((i) => i.productId))];
    const rows = await db.select().from(schema.products).where(inArray(schema.products.id, ids));
    const byId = new Map(rows.map((p) => [p.id, p]));
    // A sticker pack's five codes must be sticker designs on sale right now (src/lib/sticker-pack.ts).
    const packDesigns = input.items.some((i) => byId.get(i.productId)?.productType === STICKER_PACK_TYPE)
      ? new Set(
          (await db.select({ code: schema.products.code }).from(schema.products).where(and(eq(schema.products.productType, STICKER_TYPE), eq(schema.products.active, true))))
            .flatMap((r) => (r.code && isStickerCode(r.code) ? [r.code] : [])),
        )
      : new Set<string>();

    const unavailable: string[] = [];
    let singleSticker = false;
    let packProblem: string | null = null;
    const lines = input.items.map((i) => {
      const p = byId.get(i.productId);
      const sizeOk = p?.sizes.some((s) => s.size === i.size && s.available);
      const singleStickerOff = p?.productType === STICKER_TYPE && !SINGLE_STICKERS_ON_SALE;
      if (singleStickerOff) singleSticker = true;
      if (!p || !p.active || !sizeOk || singleStickerOff) {
        unavailable.push(p?.name ?? "");
        return null;
      }
      let selection: string[] | null = null;
      if (p.productType === STICKER_PACK_TYPE) {
        const problem = selectionProblem(i.selection, packDesigns);
        if (problem) {
          packProblem ??= problem;
          return null;
        }
        selection = normalizeSelection(i.selection ?? []);
      } else if (i.selection?.length) {
        unavailable.push(p.name);
        return null;
      }
      return { productId: p.id, size: i.size, quantity: i.quantity, unitPriceCentavos: p.priceCentavos, selection };
    });
    if (packProblem) return fail(`${packProblem}. Please check the sticker packs in your cart.`, values);
    if (singleSticker) return fail(SINGLE_STICKER_NOTICE, values);
    if (unavailable.length) {
      const names = [...new Set(unavailable.filter((n) => n !== ""))];
      const which = names.length ? `: ${names.join(", ")}` : "";
      return fail(`Some items in your cart are no longer available${which}. Please update your cart.`, values);
    }
    const valid = lines.filter((l): l is NonNullable<typeof l> => l !== null);
    const total = valid.reduce((sum, l) => sum + lineTotal(l.unitPriceCentavos, l.quantity), 0);
    const phone = normalizePhone(input.contactNumber) as string;

    // One visitor cannot create orders without limit (see checkoutLimit). A retry of an order that
    // already exists, above, is never counted or blocked. The count is taken before the check, so a
    // burst of parallel requests cannot all slip through.
    const limit = checkoutLimit();
    const rule = [{ key: checkoutKey(visitorAddress(await headers())), max: limit.max }];
    if (await countAndCheck(dbLimitStore(), rule, limit.windowSeconds)) return fail("There have been many orders from this connection in a short time, so please wait a few minutes and try again.", values);

    const orderUuid = await db.transaction(async (tx) => {
      const seq = await tx.execute(sql`select nextval('order_number_seq')::int as n`);
      const orderId = formatOrderId(regionCode, Number(seq[0].n));
      const [order] = await tx
        .insert(schema.orders)
        .values({
          orderId,
          regionCode,
          buyerName: input.name,
          university: input.university,
          universityAddress: input.universityAddress,
          yearLevel: input.yearLevel,
          homeAddressLink: "", // the Google Maps link is gone; older orders keep theirs
          homeLandmark: input.homeLandmark,
          addressRegionCode: address.region.code,
          addressRegion: address.region.name,
          addressProvinceCode: address.province?.code ?? null,
          addressProvince: address.province?.name ?? null,
          addressCityCode: address.city.code,
          addressCity: address.city.name,
          addressBarangayCode: address.barangay.code,
          addressBarangay: address.barangay.name,
          addressStreet: input.addrStreet,
          addressPostal: input.addrPostal || null,
          contactNumber: phone,
          contactLast4: lastFour(phone),
          email: input.email,
          totalCentavos: total,
          idempotencyKey: input.idempotencyKey,
        })
        .returning({ id: schema.orders.id });
      await tx.insert(schema.orderItems).values(valid.map((l) => ({ ...l, orderUuid: order.id })));
      await tx.insert(schema.statusEvents).values({ orderUuid: order.id, status: "order_received" });
      return order.id;
    });
    return { ok: true, orderUuid };
  } catch (e) {
    // Two taps racing on the same key: the loser finds the winner's order.
    if (typeof e === "object" && e && "code" in e && (e as { code?: string }).code === "23505") {
      const again = await savedOrder().catch(() => null);
      if (again && again !== "other") return { ok: true, orderUuid: again.id };
    }
    console.error("createOrder failed");
    return fail("Something went wrong saving your order. Nothing was charged, so please try again in a moment.", values);
  }
}
