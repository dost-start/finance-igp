import { describe, expect, it } from "vitest";
import { formatAddress, looksLikeLink } from "./address";
import { checkoutSchema, fieldError } from "./checkout";
import { formatOrderId, ORDER_ID_PATTERN } from "./order-id";
import { formatPhone, lastFour, normalizePhone } from "./phone";

const valid = {
  name: "Juan Dela Cruz",
  university: "University of the Philippines Diliman",
  universityAddress: "Quezon City, Metro Manila",
  yearLevel: "2nd_year",
  addrRegion: "1300000000",
  addrProvince: "",
  addrCity: "1380600000",
  addrBarangay: "1380601001",
  addrStreet: "Unit 4B, 123 Rizal Street",
  addrPostal: "1100",
  homeLandmark: "Beside the blue church",
  contactNumber: "0917 123 4567",
  email: "Juan@Example.com",
  emailConfirm: "juan@example.com ",
  consent: "on",
  idempotencyKey: "6f1c1d4e-2f4b-4c3a-9d55-0a1b2c3d4e5f",
  items: [{ productId: "3f262f80-c88b-4740-9fa7-2988d2bedd1c", size: "M", quantity: 2 }],
};

describe("order id (FR02.01)", () => {
  it("builds R + region + 6 digits with no dash", () => {
    expect(formatOrderId("13", 1)).toBe("R13000001");
    expect(formatOrderId("16", 123456)).toBe("R16123456");
    expect(ORDER_ID_PATTERN.test(formatOrderId("07", 42))).toBe(true);
  });
  it("rejects unknown regions and out-of-range numbers", () => {
    expect(() => formatOrderId("15", 1)).toThrow();
    expect(() => formatOrderId("13", 0)).toThrow();
    expect(() => formatOrderId("13", 1_000_000)).toThrow();
  });
});

describe("phone (PH mobiles only, stored as 12 digits)", () => {
  it("accepts the usual ways of writing a PH mobile and stores 639XXXXXXXXX", () => {
    for (const raw of ["0917 123 4567", "+63 917 123 4567", "63 917 123 4567", "917-123-4567", "(0917) 1234567", "+639171234567"]) {
      expect(normalizePhone(raw)).toBe("639171234567");
    }
    expect(lastFour("639171234567")).toBe("4567");
    expect(formatPhone("639171234567")).toBe("+63 917 123 4567");
    expect(formatPhone("09171234567")).toBe("09171234567"); // older orders show as saved
  });
  it("rejects foreign numbers, landlines, 8-prefixed numbers and junk", () => {
    for (const raw of ["+65 9123 4567", "02 8123 4567", "0817 123 4567", "0917 123 456", "0917 123 45678", "12345", "call me maybe", "+1 917 123 4567"]) {
      expect(normalizePhone(raw)).toBeNull();
    }
  });
});

describe("written address", () => {
  it("joins the parts the courier reads and skips empty ones", () => {
    expect(formatAddress({ addressStreet: "123 Rizal St", addressBarangay: "Barangay 1", addressCity: "City of Manila", addressProvince: null, addressRegion: "National Capital Region (NCR)", addressPostal: "1000" })).toBe(
      "123 Rizal St, Barangay 1, City of Manila, National Capital Region (NCR), 1000",
    );
  });
  it("falls back to the Maps link on older orders", () => {
    expect(formatAddress({ homeAddressLink: "https://maps.app.goo.gl/x" })).toBe("https://maps.app.goo.gl/x");
  });
  it("spots links pasted out of habit", () => {
    for (const v of ["https://maps.app.goo.gl/abc", "www.google.com/maps", "maps.google.com", "goo.gl/maps/x"]) expect(looksLikeLink(v)).toBe(true);
    expect(looksLikeLink("Beside the blue church")).toBe(false);
  });
});

describe("checkout schema", () => {
  it("accepts a valid order and lowercases the email", () => {
    const r = checkoutSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("juan@example.com");
  });
  it("requires the email twice to match", () => {
    const r = checkoutSchema.safeParse({ ...valid, emailConfirm: "other@example.com" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(["emailConfirm"]);
  });
  it("rejects a missing region, missing consent, empty cart and a filled honeypot", () => {
    expect(checkoutSchema.safeParse({ ...valid, addrRegion: "" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, consent: "" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, website: "http://spam" }).success).toBe(false);
  });
  it("refuses links in the street and landmark, a bad postal code and a foreign phone", () => {
    expect(checkoutSchema.safeParse({ ...valid, addrStreet: "https://maps.app.goo.gl/abc123" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, homeLandmark: "maps.google.com/x" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, addrPostal: "110" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, addrPostal: "" }).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...valid, contactNumber: "+65 9123 4567" }).success).toBe(false);
  });
  it("checks one field at a time with the server's messages", () => {
    expect(fieldError("email", "not-an-email")).toBe("Enter a valid email address");
    expect(fieldError("email", "a@b.co")).toBeNull();
    expect(fieldError("emailConfirm", "A@b.co ", { email: "a@b.co" })).toBeNull();
    expect(fieldError("emailConfirm", "x@b.co", { email: "a@b.co" })).toBe("The two email addresses do not match");
    expect(fieldError("contactNumber", "0917 123 4567")).toBeNull();
    expect(fieldError("homeLandmark", "ok")).toBe("Add a landmark near your home");
  });
});

describe("sameOrder", () => {
  const shirt = { productId: "p1", size: "M", quantity: 2, selection: null };
  const pack = { productId: "p2", size: "Pack", quantity: 1, selection: ["S03", "S01", "S02", "S05", "S04"] };

  it("matches the same email and lines, ignoring case and order", async () => {
    const { sameOrder } = await import("./checkout");
    expect(sameOrder({ email: "Ana@Example.com", items: [shirt, pack] }, "ana@example.com", [{ ...pack, selection: ["S01", "S02", "S03", "S04", "S05"] }, shirt])).toBe(true);
  });

  it("refuses a different email or different lines", async () => {
    const { sameOrder } = await import("./checkout");
    expect(sameOrder({ email: "ana@example.com", items: [shirt] }, "ben@example.com", [shirt])).toBe(false);
    expect(sameOrder({ email: "ana@example.com", items: [shirt] }, "ana@example.com", [{ ...shirt, quantity: 3 }])).toBe(false);
    expect(sameOrder({ email: "ana@example.com", items: [shirt] }, "ana@example.com", [shirt, pack])).toBe(false);
  });
});

describe("school address length", () => {
  it("says too short, with the minimum, instead of a generic error", () => {
    expect(fieldError("universityAddress", "Qc")).toMatch(/^School address is too short.*5 characters/);
    expect(fieldError("universityAddress", "")).toBe("Enter your university or college address");
    expect(fieldError("universityAddress", "Quezon City")).toBeNull();
  });
});
