// Common Philippine school abbreviations, so the checkout form can ask "Do you mean ...?" when a buyer
// types an abbreviation instead of the full name. Keys are lowercase with no spaces or punctuation.
const SCHOOLS: Record<string, string> = {
  up: "University of the Philippines",
  upd: "University of the Philippines Diliman",
  upm: "University of the Philippines Manila",
  uplb: "University of the Philippines Los Baños",
  upv: "University of the Philippines Visayas",
  upmin: "University of the Philippines Mindanao",
  upou: "University of the Philippines Open University",
  upb: "University of the Philippines Baguio",
  upcebu: "University of the Philippines Cebu",
  admu: "Ateneo de Manila University",
  ateneo: "Ateneo de Manila University",
  dlsu: "De La Salle University",
  dlsud: "De La Salle University - Dasmariñas",
  dlsul: "De La Salle Lipa",
  ust: "University of Santo Tomas",
  feu: "Far Eastern University",
  adamson: "Adamson University",
  pup: "Polytechnic University of the Philippines",
  tup: "Technological University of the Philippines",
  plm: "Pamantasan ng Lungsod ng Maynila",
  plp: "Pamantasan ng Lungsod ng Pasig",
  nu: "National University",
  ue: "University of the East",
  mapua: "Mapúa University",
  mu: "Mapúa University",
  ceu: "Centro Escolar University",
  lpu: "Lyceum of the Philippines University",
  sbu: "San Beda University",
  sbc: "San Beda University",
  ciit: "CIIT College of Arts and Technology",
  fatima: "Our Lady of Fatima University",
  olfu: "Our Lady of Fatima University",
  ama: "AMA University",
  sti: "STI College",
  bulsu: "Bulacan State University",
  batstateu: "Batangas State University",
  pnu: "Philippine Normal University",
  pwu: "Philippine Women's University",
  pcu: "Philippine Christian University",
  csu: "Cagayan State University",
  cmu: "Central Mindanao University",
  cpu: "Central Philippine University",
  msu: "Mindanao State University",
  msuiit: "Mindanao State University - Iligan Institute of Technology",
  xu: "Xavier University - Ateneo de Cagayan",
  usc: "University of San Carlos",
  usjr: "University of San Jose - Recoletos",
  uc: "University of Cebu",
  cit: "Cebu Institute of Technology - University",
  citu: "Cebu Institute of Technology - University",
  uv: "University of the Visayas",
  usls: "University of St. La Salle",
  wvsu: "West Visayas State University",
  isu: "Isabela State University",
  slu: "Saint Louis University",
  ub: "University of Baguio",
  uep: "University of Eastern Philippines",
  lnu: "Leyte Normal University",
  ssu: "Samar State University",
  dlsmhsi: "De La Salle Medical and Health Sciences Institute",
  nwssu: "Northwest Samar State University",
  addu: "Ateneo de Davao University",
  um: "University of Mindanao",
  dnsc: "Davao del Norte State College",
  ustp: "University of Science and Technology of Southern Philippines",
  lspu: "Laguna State Polytechnic University",
  cvsu: "Cavite State University",
  ndmu: "Notre Dame of Marbel University",
  ndu: "Notre Dame University",
  ndmc: "Notre Dame of Midsayap College",
  lsu: "Leyte State University",
  vsu: "Visayas State University",
  evsu: "Eastern Visayas State University",
  nvsu: "Nueva Vizcaya State University",
  clsu: "Central Luzon State University",
  tsu: "Tarlac State University",
  psu: "Pangasinan State University",
  dhvsu: "Don Honorio Ventura State University",
  tip: "Technological Institute of the Philippines",
  psau: "Pampanga State Agricultural University",
  bpsu: "Bataan Peninsula State University",
  ntc: "National Teachers College",
  eac: "Emilio Aguinaldo College",
  nct: "National College of Technology",
  jru: "José Rizal University",
  arellano: "Arellano University",
  au: "Arellano University",
  letran: "Colegio de San Juan de Letran",
  csb: "De La Salle - College of Saint Benilde",
  benilde: "De La Salle - College of Saint Benilde",
  pmma: "Philippine Merchant Marine Academy",
  pma: "Philippine Military Academy",
  rtu: "Rizal Technological University",
  eulogio: "Eulogio \"Amang\" Rodriguez Institute of Science and Technology",
  earist: "Eulogio \"Amang\" Rodriguez Institute of Science and Technology",
  umak: "University of Makati",
  mmsu: "Mariano Marcos State University",
  bisu: "Bohol Island State University",
  cnu: "Cebu Normal University",
  ctu: "Cebu Technological University",
};

function key(s: string): string {
  return s.toLowerCase().replace(/[^a-z]/g, "");
}

type Generated = Record<string, string[]>;

// Returns up to three full names the entry could stand for, best guess first, or [] when it does not look
// like an abbreviation. Hand-picked entries above come first (they cover 2-letter ones like UP and NU); the
// generated map (initials of ~1,700 schools, see scripts/gen-school-acronyms.py) fills in the rest. Only
// short single-word entries count, so "University of Cebu" is never second-guessed.
export function suggestSchoolNames(input: string, generated: Generated | null): string[] {
  const t = input.trim();
  if (t.length < 2 || t.length > 12 || /\s/.test(t.replace(/\./g, ""))) return [];
  const k = key(t);
  if (k.length < 2) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (name: string | undefined) => {
    if (!name) return;
    const nk = key(name);
    if (nk === k || seen.has(nk)) return;
    seen.add(nk);
    out.push(name);
  };
  add(SCHOOLS[k]);
  for (const name of generated?.[k] ?? []) add(name);
  return out.slice(0, 3);
}

// Kept for callers that only want the single curated answer.
export function expandSchoolAbbreviation(input: string): string | null {
  return suggestSchoolNames(input, null)[0] ?? null;
}

// How admin screens show a buyer's school: the full name when what they typed is a known abbreviation
// ("UP" becomes "University of the Philippines (UP)"), otherwise exactly what they typed.
export function schoolDisplayName(typed: string): string {
  const full = expandSchoolAbbreviation(typed);
  return full ? `${full} (${typed.trim()})` : typed;
}
