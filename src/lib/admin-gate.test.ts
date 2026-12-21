import { describe, expect, it } from "vitest";
import { decideAdminGate, gateCookieValue } from "./admin-gate";

const KEY = "test-key-123";
const base = { linkKey: null, gateCookie: undefined, hasSessionCookie: false, key: KEY };

describe("decideAdminGate", () => {
  it("hides every admin address from a stranger", async () => {
    for (const pathname of ["/admin", "/admin/signin", "/admin/orders", "/admin/data"]) {
      expect(await decideAdminGate({ ...base, pathname })).toEqual({ action: "not-found" });
    }
  });

  it("opens the gate with the right secret link and stores a hash, not the key", async () => {
    const d = await decideAdminGate({ ...base, pathname: "/admin/signin", linkKey: KEY });
    expect(d).toEqual({ action: "open-gate", cookieValue: await gateCookieValue(KEY) });
    if (d.action === "open-gate") expect(d.cookieValue).not.toContain(KEY);
  });

  it("refuses a wrong or partial key", async () => {
    for (const linkKey of ["wrong", "test-key-12", "", "test-key-1234"]) {
      expect(await decideAdminGate({ ...base, pathname: "/admin/signin", linkKey })).toEqual({ action: "not-found" });
    }
  });

  it("only takes the key on the sign-in page", async () => {
    expect(await decideAdminGate({ ...base, pathname: "/admin", linkKey: KEY })).toEqual({ action: "not-found" });
  });

  it("lets a browser with the gate cookie back to sign-in", async () => {
    const gateCookie = await gateCookieValue(KEY);
    expect(await decideAdminGate({ ...base, pathname: "/admin/signin", gateCookie })).toEqual({ action: "next" });
    expect(await decideAdminGate({ ...base, pathname: "/admin/orders", gateCookie })).toEqual({ action: "redirect-signin" });
  });

  it("does not accept a gate cookie made from another key", async () => {
    const gateCookie = await gateCookieValue("old-key");
    expect(await decideAdminGate({ ...base, pathname: "/admin/signin", gateCookie })).toEqual({ action: "not-found" });
  });

  it("passes signed-in admins through to pages, which check the account themselves", async () => {
    expect(await decideAdminGate({ ...base, pathname: "/admin/orders", hasSessionCookie: true })).toEqual({ action: "next" });
  });

  it("still hides sign-in from someone with only a session cookie", async () => {
    expect(await decideAdminGate({ ...base, pathname: "/admin/signin", hasSessionCookie: true })).toEqual({ action: "not-found" });
  });

  it("keeps the old behaviour when no key is set", async () => {
    const off = { ...base, key: undefined };
    expect(await decideAdminGate({ ...off, pathname: "/admin/signin" })).toEqual({ action: "next" });
    expect(await decideAdminGate({ ...off, pathname: "/admin" })).toEqual({ action: "redirect-signin" });
    expect(await decideAdminGate({ ...off, pathname: "/admin", hasSessionCookie: true })).toEqual({ action: "next" });
    expect(await decideAdminGate({ ...off, pathname: "/admin/signin", key: "   " })).toEqual({ action: "next" });
  });
});
