import { z } from "zod";

// Pure cart logic, shared by the browser store and the unit tests. The cart lives in the
// browser only. Prices here are for display: the server recomputes every total from the
// database at checkout and never trusts these numbers.
export const MAX_QTY = 20;
export const MAX_LINES = 60;

export const cartItemSchema = z.object({
  productId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  size: z.string().min(1),
  quantity: z.number().int().min(1).max(MAX_QTY),
  unitPriceCentavos: z.number().int().min(0),
  image: z.string().optional(),
  // A sticker pack line carries the sticker codes the buyer picked (src/lib/sticker-pack.ts). Two different
  // mixes stay two lines; the same mix twice is one line with quantity 2.
  selection: z.array(z.string().min(1).max(10)).max(20).optional(),
});
export const cartSchema = z.array(cartItemSchema).max(MAX_LINES);
export type CartItem = z.infer<typeof cartItemSchema>;
export type Cart = readonly CartItem[];

// A cart line is identified by product, size and (for sticker packs) the picked codes.
export type LineKey = { productId: string; size: string; selection?: readonly string[] };

// The order of picks does not matter, so a selection is compared in sorted order.
export const selectionKey = (selection?: readonly string[]) => (selection && selection.length ? [...selection].sort().join(",") : "");

const same = (a: LineKey, b: LineKey) => a.productId === b.productId && a.size === b.size && selectionKey(a.selection) === selectionKey(b.selection);

export const lineKey = (i: LineKey): LineKey => ({ productId: i.productId, size: i.size, ...(i.selection?.length ? { selection: i.selection } : {}) });
export const lineId = (i: LineKey) => `${i.productId}|${i.size}|${selectionKey(i.selection)}`;

// What happened when the buyer pressed Add to cart, so the page can tell them the truth:
// added (new line), merged (more of a line already there), capped (the line hit MAX_QTY, some or none added),
// full (MAX_LINES reached, nothing added).
export type AddResult = { cart: Cart; outcome: "added" | "merged" | "capped" | "full"; addedQuantity: number };

export function addItemWithResult(cart: Cart, item: CartItem): AddResult {
  const want = Math.max(1, Math.floor(item.quantity));
  const existing = cart.find((i) => same(i, item));
  if (existing) {
    const quantity = Math.min(MAX_QTY, existing.quantity + want);
    const addedQuantity = quantity - existing.quantity;
    return {
      cart: cart.map((i) => (i === existing ? { ...i, quantity } : i)),
      outcome: addedQuantity < want ? "capped" : "merged",
      addedQuantity,
    };
  }
  if (cart.length >= MAX_LINES) return { cart, outcome: "full", addedQuantity: 0 };
  const quantity = Math.min(MAX_QTY, want);
  const line: CartItem = { ...item, quantity };
  if (item.selection?.length) line.selection = [...item.selection].sort();
  else delete line.selection;
  return { cart: [...cart, line], outcome: quantity < want ? "capped" : "added", addedQuantity: quantity };
}

export function addItem(cart: Cart, item: CartItem): Cart {
  return addItemWithResult(cart, item).cart;
}

export function setQuantity(cart: Cart, key: LineKey, quantity: number): Cart {
  if (!Number.isFinite(quantity) || quantity < 1) return removeItem(cart, key);
  const q = Math.min(MAX_QTY, Math.floor(quantity));
  return cart.map((i) => (same(i, key) ? { ...i, quantity: q } : i));
}

export function removeItem(cart: Cart, key: LineKey): Cart {
  return cart.filter((i) => !same(i, key));
}

// Puts a removed line back where it was (the cart's Undo). If the buyer has since added the same line again, or the
// cart is full, it does nothing rather than merge or drop other lines.
export function restoreItem(cart: Cart, item: CartItem, index: number): Cart {
  if (cart.some((i) => same(i, item)) || cart.length >= MAX_LINES) return cart;
  const at = Math.max(0, Math.min(Math.floor(index) || 0, cart.length));
  return [...cart.slice(0, at), item, ...cart.slice(at)];
}

// A typed quantity, kept between 1 and MAX_QTY. `over` tells the page the buyer asked for more than allowed, so it
// can say so instead of silently changing the number.
export function clampQuantity(raw: string): { value: number; over: boolean } {
  const n = Number(raw.replace(/\D/g, ""));
  return { value: Math.min(MAX_QTY, Math.max(1, n || 1)), over: n > MAX_QTY };
}

export const cartCount = (cart: Cart) => cart.reduce((n, i) => n + i.quantity, 0);
export const cartTotal = (cart: Cart) => cart.reduce((sum, i) => sum + i.unitPriceCentavos * i.quantity, 0);

// Anything unreadable or tampered with in localStorage becomes an empty cart.
export function parseCart(raw: string | null): Cart {
  if (!raw) return [];
  try {
    const parsed = cartSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
