// Who is asking, as far as the server can tell, for rate limits only (always hashed first).
// Order of trust: x-vercel-forwarded-for (set by Vercel and overwritten on every request, so a visitor
// cannot choose it), then x-real-ip, then the LAST x-forwarded-for entry (the one added by the nearest
// proxy; the first entries can be typed by the visitor). Otherwise "unknown".
export function visitorAddress(h: Pick<Headers, "get">): string {
  const vercel = h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel) return vercel;
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = h.get("x-forwarded-for")?.split(",");
  return forwarded?.[forwarded.length - 1]?.trim() || "unknown";
}
