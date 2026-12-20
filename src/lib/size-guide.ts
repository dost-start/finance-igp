// Size guides for the shirts and jackets (PH sizes, in inches). Measurements are taken laid flat, so "width" is the
// garment flat across the chest and "chest around" is that width x 2. A null measurement is shown as "TBA".
export type GuideRow = { size: string; width: number | null; length: number | null; armHole?: number | null; sleeve?: number | null };
export type SizeGuide = {
  title: string;
  /** Plus or minus, in inches, for each measurement (shirts only). */
  tolerance?: number;
  columns: { key: "width" | "chest" | "length" | "armHole" | "sleeve"; label: string }[];
  rows: GuideRow[];
  notes: string[];
};

const PH_NOTE = "PH sizes may run smaller than US sizes. Compare with a shirt you already own.";

export const SHIRT_GUIDE: SizeGuide = {
  title: "Shirt size guide",
  tolerance: 0.5,
  columns: [
    { key: "width", label: "Width (flat)" },
    { key: "chest", label: "Chest around" },
    { key: "length", label: "Length" },
    { key: "armHole", label: "Arm hole" },
    { key: "sleeve", label: "Sleeve" },
  ],
  rows: [
    { size: "XS", width: 18, length: 25, armHole: 12, sleeve: 7 },
    { size: "S", width: 19, length: 26, armHole: 12, sleeve: 7 },
    { size: "M", width: 20, length: 27, armHole: 12, sleeve: 7 },
    { size: "L", width: 21, length: 28, armHole: 13, sleeve: 7.5 },
    { size: "XL", width: 22, length: 29, armHole: 13, sleeve: 7.5 },
    { size: "2XL", width: null, length: null, armHole: null, sleeve: null },
  ],
  notes: [PH_NOTE],
};

export const JACKET_GUIDE: SizeGuide = {
  title: "Jacket size guide",
  columns: [
    { key: "width", label: "Width (flat)" },
    { key: "chest", label: "Chest around" },
    { key: "length", label: "Length" },
  ],
  rows: [
    { size: "S", width: 20, length: 26 },
    { size: "M", width: 21, length: 27 },
    { size: "L", width: 22, length: 28 },
    { size: "XL", width: 23, length: 29 },
    { size: "2XL", width: 24, length: 30 },
  ],
  notes: [PH_NOTE, "Jacket measurements may still change."],
};

// The guide for a product type, or null for products without one.
export function sizeGuideFor(productType: string): SizeGuide | null {
  return productType === "tshirt" ? SHIRT_GUIDE : productType === "jacket" ? JACKET_GUIDE : null;
}

export const chestAround = (width: number | null): number | null => (width === null ? null : width * 2);

// The text of one cell: a number (the guide says once that all are inches), or "TBA" when the measurement is not known yet.
export function guideCell(row: GuideRow, key: SizeGuide["columns"][number]["key"]): string {
  const v = key === "chest" ? chestAround(row.width) : row[key];
  return v === null || v === undefined ? "TBA" : String(v);
}
