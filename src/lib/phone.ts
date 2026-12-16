// Philippine mobile numbers only (Dec 11 re-calibration with finance): couriers text and call the recipient.
// Accepts 09XXXXXXXXX, 9XXXXXXXXX, 639XXXXXXXXX or +639XXXXXXXXX, with spaces, dashes or brackets, and stores the
// 12 digits 639XXXXXXXXX. Numbers starting 8 (mostly VoIP) and foreign numbers are refused.
const PH_MOBILE = /^(?:\+?63|0)?(9\d{9})$/;

export function normalizePhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s().-]/g, "");
  const m = PH_MOBILE.exec(cleaned);
  return m ? `63${m[1]}` : null;
}

// +63 917 123 4567, for people. Older orders were stored as 09XXXXXXXXX and still show as they were saved.
export function formatPhone(stored: string): string {
  const m = /^63(9\d{2})(\d{3})(\d{4})$/.exec(stored);
  return m ? `+63 ${m[1]} ${m[2]} ${m[3]}` : stored;
}

export function lastFour(normalized: string): string {
  return normalized.replace(/\D/g, "").slice(-4);
}
