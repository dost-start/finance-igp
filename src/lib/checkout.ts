import { z } from "zod";
import { MAX_LINES, MAX_QTY } from "./cart";
import { normalizePhone } from "./phone";
import { looksLikeLink } from "./address";
import { YEAR_LEVEL_KEYS } from "./year-level";

const lower = z.string().trim().toLowerCase();

export const checkoutItemSchema = z.object({
  productId: z.uuid(),
  size: z.string().min(1).max(30),
  quantity: z.number().int().min(1).max(MAX_QTY),
  // A sticker pack's picked codes; checked against the database in the checkout action (src/lib/sticker-pack.ts).
  selection: z.array(z.string().max(10)).max(20).optional(),
});

// Each field's rule on its own, so the form can check a field the moment the buyer leaves it, with the same
// messages the server sends back.
export const checkoutFields = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  university: z.string().trim().min(2, "Enter the full name of your university or college").max(160),
  universityAddress: z
    .string()
    .trim()
    .min(1, "Enter your university or college address")
    .min(5, "School address is too short. Use at least 5 characters, like “Quezon City”")
    .max(300),
  yearLevel: z.enum(YEAR_LEVEL_KEYS, "Choose your year level"),
  // The four address dropdowns hold PSGC codes; the server checks they are real and nest (src/lib/psgc).
  addrRegion: z.string().regex(/^\d{10}$/, "Choose your region"),
  addrProvince: z.string().max(10).optional().default(""),
  addrCity: z.string().regex(/^\d{10}$/, "Choose your city or municipality"),
  addrBarangay: z.string().regex(/^\d{10}$/, "Choose your barangay"),
  addrStreet: z
    .string()
    .trim()
    .min(5, "Enter your house or unit number, building and street")
    .max(150, "Keep this under 150 characters")
    .refine((v) => !looksLikeLink(v), "Type the address in words, not a link"),
  addrPostal: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}$/.test(v), "A postal code is 4 digits, or leave it empty"),
  homeLandmark: z
    .string()
    .trim()
    .min(3, "Add a landmark near your home")
    .max(100, "Keep the landmark under 100 characters")
    .refine((v) => !looksLikeLink(v), "Describe a landmark in words, not a link"),
  contactNumber: z.string().trim().refine((v) => normalizePhone(v) !== null, "Enter a Philippine mobile number, like 0917 123 4567 or +63 917 123 4567"),
  email: lower.pipe(z.email("Enter a valid email address")).pipe(z.string().max(200)),
  emailConfirm: lower,
  consent: z.string().refine((v) => v === "on", "Please confirm you have read the Privacy Notice"),
  idempotencyKey: z.uuid(),
  website: z.string().max(0).optional(), // honeypot: real people never fill it
  items: z.array(checkoutItemSchema).min(1, "Your cart is empty").max(MAX_LINES),
});

export const checkoutSchema = checkoutFields.refine((v) => v.email === v.emailConfirm, {
  path: ["emailConfirm"],
  message: "The two email addresses do not match",
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const FIELD_NAMES = [
  "name",
  "university",
  "universityAddress",
  "yearLevel",
  "addrRegion",
  "addrProvince",
  "addrCity",
  "addrBarangay",
  "addrStreet",
  "addrPostal",
  "homeLandmark",
  "contactNumber",
  "email",
  "emailConfirm",
  "consent",
] as const;

export type FieldName = (typeof FIELD_NAMES)[number];

// One field's problem, or null. The email confirmation is compared with the email as the server does it.
export function fieldError(name: FieldName, value: string, all: Record<string, string> = {}): string | null {
  if (name === "emailConfirm") {
    const norm = (v: string) => v.trim().toLowerCase();
    if (!value.trim()) return "Type your email address again";
    return norm(value) === norm(all.email ?? "") ? null : "The two email addresses do not match";
  }
  if (name === "consent") return value === "on" ? null : "Please confirm you have read the Privacy Notice";
  const rule = checkoutFields.shape[name];
  const r = rule.safeParse(value);
  return r.success ? null : (r.error.issues[0]?.message ?? "Check this field");
}

type OrderLine = { productId: string; size: string; quantity: number; selection?: readonly string[] | null };
const lineKey = (l: OrderLine) => `${l.productId}|${l.size}|${l.quantity}|${[...(l.selection ?? [])].sort().join(",")}`;

// A repeated checkout key belongs to the same order only when the email and the cart lines match too. The
// lines are compared as submitted, never re-priced, so a price change between the first try and a retry
// still finds the order that was saved.
export function sameOrder(saved: { email: string; items: readonly OrderLine[] }, email: string, items: readonly OrderLine[]): boolean {
  if (saved.email.trim().toLowerCase() !== email.trim().toLowerCase()) return false;
  const a = saved.items.map(lineKey).sort();
  const b = items.map(lineKey).sort();
  return a.length === b.length && a.every((k, i) => k === b[i]);
}
