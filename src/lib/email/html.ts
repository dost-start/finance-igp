import { ticketFormUrl } from "./templates";

// The emails are written as plain text (docs/email-templates.md). This builds the HTML copy sent
// alongside it, where the shop's own web addresses are real clickable links. Nothing else about the
// wording changes. An address a buyer typed into their name or address is left as plain text, so
// the shop's own email can never carry a clickable link to someone else's site.
const escapeHtml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const URL_PATTERN = /https?:\/\/[^\s<>"]+/g;

const originOf = (url: string | null | undefined): string | null => {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

// The sites the shop links to: its own address, and the merch ticket form.
export function linkOrigins(env: Record<string, string | undefined> = process.env): string[] {
  return [originOf(env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"), originOf(ticketFormUrl(env))].filter((o): o is string => Boolean(o));
}

function linkify(escaped: string, origins: readonly string[]): string {
  return escaped.replace(URL_PATTERN, (match) => {
    // A sentence-ending dot or bracket right after an address is not part of it.
    const trailing = /[.,;:!?)\]]+$/.exec(match)?.[0] ?? "";
    const url = trailing ? match.slice(0, -trailing.length) : match;
    const origin = originOf(url.replace(/&amp;/g, "&"));
    if (!origin || !origins.includes(origin)) return match;
    return `<a href="${url}">${url}</a>${trailing}`;
  });
}

export function toHtml(text: string, origins: readonly string[] = linkOrigins()): string {
  const body = linkify(escapeHtml(text), origins).split("\n").join("<br>\n");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111">${body}</div>`;
}
