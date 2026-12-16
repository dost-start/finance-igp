// The delivery address as couriers (J&T, LBC) need it: written text, one line. Orders placed before the address
// form (Dec 2026) have only a Google Maps link, so every reader falls back to that.
export type AddressParts = {
  addressStreet?: string | null;
  addressBarangay?: string | null;
  addressCity?: string | null;
  addressProvince?: string | null;
  addressRegion?: string | null;
  addressPostal?: string | null;
  homeAddressLink?: string | null;
};

export function formatAddress(a: AddressParts): string {
  if (!a.addressStreet || !a.addressCity) return a.homeAddressLink ?? "";
  return [a.addressStreet, a.addressBarangay, a.addressCity, a.addressProvince, a.addressRegion, a.addressPostal].filter((p) => p && p.trim()).join(", ");
}

// Buyers used to paste a Maps link; the street and landmark fields refuse links so one does not slip in by habit.
export const looksLikeLink = (v: string): boolean => /https?:|www\.|maps\.|goo\.gl/i.test(v);
