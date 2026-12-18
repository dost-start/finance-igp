// Narrows a list of places (barangays) as the buyer types. Pure so it can be tested; the combobox in
// src/components/address-fields.tsx uses it. Matching ignores case, accents (ñ = n), extra spaces, punctuation
// and a leading "Barangay"/"Brgy."/"Bgy.", so "brgy 12", "Barangay 12" and "12" all find "Barangay 12".
export type Place = { code: string; name: string };

const PREFIX = /^(barangay|brgy|bgy|bry)\b\.?\s*/;

export function normalizePlace(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(PREFIX, "")
    .trim();
}

// Lower is better: exact, then starts with, then a later word starts with, then contains anywhere.
function rank(name: string, needle: string): number {
  if (name === needle) return 0;
  if (name.startsWith(needle)) return 1;
  if (name.split(" ").some((w) => w.startsWith(needle)) || name.includes(" " + needle)) return 2;
  if (name.includes(needle)) return 3;
  return -1;
}

// Every place matching what was typed, best matches first, then in list order. An empty query returns the
// whole list unchanged.
export function matchPlaces<T extends Place>(items: T[], query: string): T[] {
  const needle = normalizePlace(query);
  if (!needle) return items;
  return items
    .map((item, i) => ({ item, i, r: rank(normalizePlace(item.name), needle) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.item);
}

// The one place the typed text settles on, if any: an exact name match, or the only match left. Used to pick a
// barangay for the buyer as soon as their typing leaves no doubt.
export function settledPlace<T extends Place>(items: T[], query: string): T | null {
  const needle = normalizePlace(query);
  if (!needle) return items.length === 1 ? items[0] : null;
  const exact = items.filter((p) => normalizePlace(p.name) === needle);
  if (exact.length === 1) return exact[0];
  const matches = matchPlaces(items, query);
  return matches.length === 1 ? matches[0] : null;
}
