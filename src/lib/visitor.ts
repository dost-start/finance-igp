// Who is asking, as far as the server can tell: x-real-ip (set by Vercel to the address that connected,
// and not something a visitor can add to), else the first address in x-forwarded-for, else "unknown".
// Used only for rate limits, always hashed first.
export function visitorAddress(h: Pick<Headers, "get">): string {
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
