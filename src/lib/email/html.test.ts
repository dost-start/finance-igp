import { describe, expect, it } from "vitest";
import { linkOrigins, toHtml } from "./html";
import { renderEmail2, renderEmail9 } from "./templates";

const ORIGINS = ["https://start-shop-six.vercel.app", "https://forms.gle", "https://example.com"];

describe("toHtml", () => {
  it("turns web addresses into clickable links", () => {
    const html = toHtml("Form: https://forms.gle/abc123", ORIGINS);
    expect(html).toContain('<a href="https://forms.gle/abc123">https://forms.gle/abc123</a>');
  });

  it("keeps a sentence-ending dot outside the link", () => {
    const html = toHtml("Open https://example.com/track/abc.", ORIGINS);
    expect(html).toContain('<a href="https://example.com/track/abc">https://example.com/track/abc</a>.');
  });

  it("escapes markup in buyer-typed text so it cannot inject HTML", () => {
    const html = toHtml('Hello <script>alert("x")</script> & friends');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp; friends");
  });

  it("keeps line breaks", () => {
    expect(toHtml("one\ntwo")).toContain("one<br>\ntwo");
  });

  it("links the ticket form and tracking link in the real emails", () => {
    const form = "https://forms.gle/zBbN6uNYwXVEafYT8";
    const e9 = toHtml(renderEmail9({ buyerName: "Ana", reason: "Unreadable receipt", deadline: new Date() }, form).text, ORIGINS);
    expect(e9).toContain(`<a href="${form}">${form}</a>`);
    const token = "a".repeat(64);
    const e2 = toHtml(renderEmail2({ buyerName: "Ana", orderId: "R13000001", trackingUrl: `https://start-shop-six.vercel.app/track/${token}`, contactLast4: "4567", items: [], totalCentavos: 100 }, form).text, ORIGINS);
    expect(e2).toContain(`<a href="https://start-shop-six.vercel.app/track/${token}">`);
  });

  it("leaves an address a buyer typed as plain text", () => {
    const html = toHtml("Hello Ana https://evil.example/login, your order", ORIGINS);
    expect(html).not.toContain("<a ");
    expect(html).toContain("https://evil.example/login");
  });

  it("does not link a look-alike of the shop's address", () => {
    const html = toHtml("https://start-shop-six.vercel.app.evil.example/track", ORIGINS);
    expect(html).not.toContain("<a ");
  });
});

describe("linkOrigins", () => {
  it("allows the shop's own address and the ticket form", () => {
    expect(linkOrigins({ NEXT_PUBLIC_SITE_URL: "https://shop.example/", MERCH_TICKET_FORM_URL: "https://forms.gle/abc" })).toEqual(["https://shop.example", "https://forms.gle"]);
  });

  it("skips a setting that is not a web address", () => {
    expect(linkOrigins({ NEXT_PUBLIC_SITE_URL: "not a url" })).toEqual([]);
  });
});

