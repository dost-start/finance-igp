// START Mix & Match Sticker Pack (PK01): the buyer picks five stickers from the sixteen designs (ST01-ST16), per
// the finance product doc ("START_ COLLECTIONS.md", section 02). Each pack keeps its own selection, so one cart can
// hold two different mixes, and the pack is charged once at its own price (the PK01 product's price in the admin).
//
// OPEN QUESTIONS FOR FINANCE (safe defaults below; change the constant, no other code needs to move):
//   1. Pack price: set on the PK01 product in the admin. Seeded at a placeholder of PHP 150 (5 x the single price).
//   2. Can a design repeat in one pack? STICKER_PACK_ALLOW_REPEATS, default false (five different designs).
//   3. Do single stickers stay on sale? SINGLE_STICKERS_ON_SALE, default true (no change from today).
export const STICKER_PACK_SIZE = 5;
export const STICKER_PACK_ALLOW_REPEATS = false; // OPEN QUESTION 2, see above
export const SINGLE_STICKERS_ON_SALE = true; // OPEN QUESTION 3, see above

export const STICKER_PACK_TYPE = "sticker_pack";
export const STICKER_PACK_CODE = "PK01";
export const STICKER_TYPE = "sticker";

const CODE = /^ST\d{2}$/;
export const isStickerCode = (code: string) => CODE.test(code);

// How many of one design a single pack may hold.
export const maxPerDesign = (allowRepeats = STICKER_PACK_ALLOW_REPEATS) => (allowRepeats ? STICKER_PACK_SIZE : 1);

// A pack's selection as stored and compared: the codes sorted, one entry per piece (["ST01", "ST01", "ST04", ...]).
export function normalizeSelection(codes: readonly string[]): string[] {
  return [...codes].sort();
}

// Why a selection cannot be a pack, or null when it can. `available` holds the codes of the sticker designs on
// sale for packs right now; the server passes the database's list, the picker its own.
export function selectionProblem(codes: readonly string[] | null | undefined, available: ReadonlySet<string>, allowRepeats = STICKER_PACK_ALLOW_REPEATS): string | null {
  if (!codes || codes.length !== STICKER_PACK_SIZE) return `Pick exactly ${STICKER_PACK_SIZE} stickers for each pack`;
  const counts = new Map<string, number>();
  for (const c of codes) {
    if (!isStickerCode(c) || !available.has(c)) return "One of the stickers in a pack is no longer available";
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  if ([...counts.values()].some((n) => n > maxPerDesign(allowRepeats))) return "Each sticker in a pack must be a different design";
  return null;
}

// "ST01, ST03 x2, ST09" for the cart, emails, the admin and the CSVs. Counts only appear for repeats.
export function describeSelection(codes: readonly string[] | null | undefined): string {
  if (!codes || codes.length === 0) return "";
  const counts = new Map<string, number>();
  for (const c of normalizeSelection(codes)) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts].map(([c, n]) => (n > 1 ? `${c} x${n}` : c)).join(", ");
}

// One order line as words, shared by the emails and the admin. A pack shows its stickers in place of a size.
export function describeItem(i: { name: string; size: string; quantity: number; selection?: readonly string[] | null }): string {
  const what = i.selection?.length ? `Stickers: ${describeSelection(i.selection)}` : `Size: ${i.size}`;
  return `${i.quantity} x ${i.name} (${what})`;
}
