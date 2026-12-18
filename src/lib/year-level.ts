// The buyer's year level, asked at checkout (alignment meeting, Dec 18) so finance can see who buys. Stored as
// the key; the label is what people read on the admin pages, the shop audit tab and the CSV exports.
export const YEAR_LEVELS = [
  ["1st_year", "1st year"],
  ["2nd_year", "2nd year"],
  ["3rd_year", "3rd year"],
  ["4th_year", "4th year"],
  ["graduate", "Graduate studies"],
  ["alumni", "Alumni"],
  ["non_dost", "Non-DOST scholar"],
] as const;

export type YearLevel = (typeof YEAR_LEVELS)[number][0];

export const YEAR_LEVEL_KEYS = YEAR_LEVELS.map(([k]) => k) as [YearLevel, ...YearLevel[]];

const LABELS = new Map<string, string>(YEAR_LEVELS);

// The label for a stored key. Orders placed before the field existed have none.
export function yearLevelLabel(key: string | null | undefined): string {
  if (!key) return "";
  return LABELS.get(key) ?? key;
}
