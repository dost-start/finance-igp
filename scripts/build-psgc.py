#!/usr/bin/env python3
"""Builds src/lib/psgc/psgc.json, the address list behind the checkout's Region, Province, City and Barangay
dropdowns, from the Philippine Statistics Authority's PSGC publication datafile.

1. Download the latest "PSGC Publication Datafile" (.xlsx) from https://psa.gov.ph/classification/psgc
   (PSA blocks scripted downloads, so save it with a browser). Data: PSA, CC BY 4.0.
2. Run: python3 -I scripts/build-psgc.py path/to/PSGC-3Q-2026-Publication-Datafile.xlsx
   A .csv saved from the PSGC sheet works too.

Standard library only (the .xlsx is read as the zip of XML files it is). The script finds the columns by their
headings, so a quarterly file with reordered columns still works, and it stops with a message when a row does not
fit the hierarchy, instead of writing a list that would reject real addresses.

How the 10-digit PSGC code nests: RR PPP MM BBB = region, province, city/municipality, barangay.
- NCR has no provinces: its cities sit straight under the region.
- Highly urbanized and independent component cities (Cebu City, Isabela City...) carry their own province
  slot, so the 10-digit code puts them outside any province. The old 9-digit correspondence code still nests
  them under their geographic province, which is where buyers look for them; they are listed there.
- The City of Manila has sub-municipalities (Tondo, Sampaloc...): their barangays belong to Manila.
- BARMM's Special Geographic Area and the City of Isabela are listed by PSA with no level at the province
  slot; they are treated as provinces so buyers find them in the Province list.
"""
import csv, json, os, re, sys, zipfile
import xml.etree.ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "lib", "psgc", "psgc.json")


def col_index(ref):
    letters = re.match(r"[A-Z]+", ref).group(0)
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_xlsx(path):
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
                shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        target = {r.get("Id"): r.get("Target") for r in rels}
        sheets = []
        for s in wb.find("m:sheets", NS):
            rid = s.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
            t = target[rid].lstrip("/")
            sheets.append((s.get("name"), t if t.startswith("xl/") else "xl/" + t))
        # The PSGC sheet is the one whose name says so; otherwise the largest sheet.
        sheets.sort(key=lambda s: (s[0].strip().upper() != "PSGC", -z.getinfo(s[1]).file_size))
        root = ET.fromstring(z.read(sheets[0][1]))
        rows = []
        for row in root.iter("{%s}row" % NS["m"]):
            cells = {}
            for c in row.findall("m:c", NS):
                v = c.find("m:v", NS)
                if c.get("t") == "s" and v is not None:
                    val = shared[int(v.text)]
                elif c.get("t") == "inlineStr":
                    val = "".join(t.text or "" for t in c.iter("{%s}t" % NS["m"]))
                else:
                    val = v.text if v is not None else ""
                cells[col_index(c.get("r"))] = val
            if cells:
                rows.append([cells.get(i, "") for i in range(max(cells) + 1)])
        return rows


def read_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        return list(csv.reader(f))


def find_header(rows):
    for i, r in enumerate(rows[:30]):
        low = [str(c).strip().lower() for c in r]
        code = next((j for j, c in enumerate(low) if "psgc" in c and "10" in c), None)
        if code is None:
            code = next((j for j, c in enumerate(low) if c in ("psgc", "code", "psgc code")), None)
        name = next((j for j, c in enumerate(low) if c == "name"), None)
        level = next((j for j, c in enumerate(low) if "geographic level" in c or c == "level"), None)
        corr = next((j for j, c in enumerate(low) if "correspondence" in c), None)
        if code is not None and name is not None and level is not None:
            return i, code, name, level, corr
    sys.exit("Could not find the PSGC, Name and Geographic Level headings in the first 30 rows.")


def clean_code(v):
    s = re.sub(r"\D", "", str(v).split(".")[0])
    return s.zfill(10) if s else ""


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    rows = read_xlsx(path) if path.lower().endswith(".xlsx") else read_csv(path)
    h, ci, ni, li, cri = find_header(rows)

    entries = {}
    for r in rows[h + 1 :]:
        if len(r) <= max(ci, ni, li):
            continue
        code, name, level = clean_code(r[ci]), " ".join(str(r[ni]).split()), str(r[li]).strip()
        if len(code) != 10 or not name:
            continue
        corr = clean_code(r[cri]).lstrip("0").zfill(9) if cri is not None and cri < len(r) and str(r[cri]).strip() else ""
        entries[code] = {"code": code, "name": name, "level": level, "corr": corr}

    by_level = lambda *lv: [e for e in entries.values() if e["level"] in lv]
    regions = sorted(by_level("Reg"), key=lambda e: e["code"])
    provinces = {e["code"]: e for e in by_level("Prov", "SGU")}
    # PSA also lists groupings with no level at the province slot: "Special Geographic Area" (BARMM) and
    # "City of Isabela (Not a Province)". Buyers look for those places there, so they become Province entries.
    for e in by_level(""):
        if e["code"][5:] == "00000" and e["code"][2:5] != "000":
            provinces[e["code"]] = {**e, "name": e["name"].replace(" (Not a Province)", "")}
    prov_by_corr = {e["corr"][:4]: e["code"] for e in provinces.values() if e["corr"]}
    region_codes = {e["code"][:2] for e in regions}
    if not regions or not provinces:
        sys.exit("No regions or provinces found: is this the PSGC publication datafile?")

    cities = {}
    for e in by_level("City", "Mun"):
        region = e["code"][:2]
        if region not in region_codes:
            sys.exit(f"{e['name']} ({e['code']}) belongs to no known region")
        prov = e["code"][:5] + "00000"
        if prov not in provinces:
            # An independent city: list it under its geographic province when the old code says which one.
            prov = prov_by_corr.get(e["corr"][:4]) if e["corr"] else None
            if prov and provinces[prov]["code"][:2] != region:
                prov = None
        cities[e["code"]] = {"code": e["code"], "name": e["name"], "province": prov, "region": region}

    barangays = {}
    orphans = []
    for e in by_level("Bgy"):
        parent = None
        for cand in (e["code"][:7] + "000", e["code"][:5] + "00000"):
            p = entries.get(cand)
            if p and p["level"] in ("City", "Mun"):
                parent = cand
                break
            if p and p["level"] == "SubMun":  # Manila's districts: the barangay belongs to the city
                parent = cand[:5] + "00000"
                break
        if parent not in cities:
            orphans.append(f"{e['name']} ({e['code']})")
            continue
        barangays.setdefault(parent, []).append([e["code"], e["name"]])
    if orphans:
        sys.exit(f"{len(orphans)} barangays fit under no city, for example {orphans[:5]}")

    out = {
        "source": os.path.basename(path),
        "regions": [[e["code"], e["name"]] for e in regions],
        "provinces": sorted([[p["code"], p["name"], p["code"][:2]] for p in provinces.values()], key=lambda p: p[1]),
        "cities": sorted([[c["code"], c["name"], c["province"], c["region"]] for c in cities.values()], key=lambda c: c[1]),
        "barangays": {k: sorted(v, key=lambda b: b[1]) for k, v in sorted(barangays.items())},
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    n_b = sum(len(v) for v in barangays.values())
    print(f"Wrote {OUT}: {len(regions)} regions, {len(provinces)} provinces, {len(cities)} cities and municipalities, {n_b} barangays")
    no_prov = [c["name"] for c in cities.values() if c["province"] is None and c["region"] != "13"]
    if no_prov:
        print(f"Outside NCR with no province ({len(no_prov)}), shown under 'Cities not in a province': {', '.join(sorted(no_prov)[:20])}")


main()
