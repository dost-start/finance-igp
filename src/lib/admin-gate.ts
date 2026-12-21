// The admin area is hidden from the public. A browser reaches /admin/signin only through the
// secret link /admin/signin?k=<ADMIN_SIGNIN_KEY>; that visit leaves a gate cookie so the same
// browser can come back later (sign-out, an expired session, an access-denied error) without
// the link. Everyone else gets the ordinary 404 page for every /admin address.
// Without ADMIN_SIGNIN_KEY set, the gate is off and /admin behaves as before (sign-in page public).
// This only hides the area. Every admin page, action and file route still checks admin_accounts.

export const GATE_COOKIE = "admin-gate";
export const GATE_MAX_AGE = 90 * 24 * 60 * 60; // 90 days
export const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export type GateDecision =
  | { action: "next" }
  | { action: "redirect-signin" }
  | { action: "not-found" }
  // The secret link was used: drop ?k= from the address bar and set the gate cookie.
  | { action: "open-gate"; cookieValue: string };

async function sha256Hex(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// The cookie holds a hash, never the key itself.
export function gateCookieValue(key: string): Promise<string> {
  return sha256Hex(`admin-gate:v1:${key}`);
}

// Compares hashes so the time taken does not depend on how much of a guess was right.
async function sameSecret(given: string | null | undefined, expected: string): Promise<boolean> {
  if (!given) return false;
  const [a, b] = await Promise.all([sha256Hex(given), sha256Hex(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function decideAdminGate(input: {
  pathname: string;
  linkKey: string | null;
  gateCookie: string | undefined;
  hasSessionCookie: boolean;
  key: string | undefined;
}): Promise<GateDecision> {
  const { pathname, linkKey, gateCookie, hasSessionCookie } = input;
  const key = input.key?.trim();
  const isSignIn = pathname === "/admin/signin";

  if (!key) {
    if (isSignIn || hasSessionCookie) return { action: "next" };
    return { action: "redirect-signin" };
  }

  if (isSignIn && (await sameSecret(linkKey, key))) return { action: "open-gate", cookieValue: await gateCookieValue(key) };

  const gateOpen = await sameSecret(gateCookie, await gateCookieValue(key));
  if (isSignIn) return gateOpen ? { action: "next" } : { action: "not-found" };
  if (hasSessionCookie) return { action: "next" };
  return gateOpen ? { action: "redirect-signin" } : { action: "not-found" };
}
