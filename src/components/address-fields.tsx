"use client";

import { useEffect, useState, type ReactNode } from "react";

// Region, then Province, then City/Municipality, then Barangay, from PSA's official PSGC list (served one level at
// a time by /api/psgc), then the typed street line. Built to the address-capture plan of Dec 15: written text a
// courier can use, no Google Maps link. NCR has no provinces, so its Province dropdown is skipped. The server
// checks every code again (src/lib/psgc).
type Place = { code: string; name: string };

const cache = new Map<string, Promise<Place[]>>();
function load(query: string): Promise<Place[]> {
  let p = cache.get(query);
  if (!p) {
    p = fetch(`/api/psgc${query}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: Place[] }) => d.items)
      .catch(() => {
        cache.delete(query);
        return [];
      });
    cache.set(query, p);
  }
  return p;
}

// Loads one list whenever its query changes; null query = nothing to load yet.
function useList(query: string | null): { items: Place[]; loading: boolean } {
  const [state, setState] = useState<{ query: string | null; items: Place[] }>({ query: null, items: [] });
  useEffect(() => {
    if (query === null) return;
    let live = true;
    load(query).then((items) => live && setState({ query, items }));
    return () => {
      live = false;
    };
  }, [query]);
  if (query === null) return { items: [], loading: false };
  return { items: state.query === query ? state.items : [], loading: state.query !== query };
}

const chevron = (
  <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-4 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m5 7.5 5 5 5-5" />
  </svg>
);

export type AddressInitial = { addrRegion: string; addrProvince: string; addrCity: string; addrBarangay: string };

export function AddressFields({
  initial,
  inputClass,
  Field,
  err,
  onPicked,
}: {
  initial: AddressInitial;
  inputClass: string;
  Field: (p: { id: string; label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode }) => ReactNode;
  err: (k: string) => string | undefined;
  onPicked: (name: string) => void;
}) {
  const [region, setRegion] = useState(initial.addrRegion);
  const [province, setProvince] = useState(initial.addrProvince);
  const [city, setCity] = useState(initial.addrCity);
  const [barangay, setBarangay] = useState(initial.addrBarangay);
  const [filter, setFilter] = useState("");

  const regions = useList("");
  const provinces = useList(region ? `?region=${region}` : null);
  const noProvinces = !!region && !provinces.loading && provinces.items.length === 0;
  const cityQuery = region && (noProvinces || province) ? `?region=${region}&province=${noProvinces ? "" : province}` : null;
  const cities = useList(cityQuery);
  const barangays = useList(city ? `?city=${city}` : null);

  const needle = filter.trim().toLowerCase();
  const shownBarangays = needle ? barangays.items.filter((b) => b.name.toLowerCase().includes(needle) || b.code === barangay) : barangays.items;

  const aria = (k: string) => ({ "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-error` : undefined });
  const pick = (name: string, set: (v: string) => void, reset: (() => void)[]) => (e: { target: { value: string } }) => {
    set(e.target.value);
    reset.forEach((r) => r());
    onPicked(name);
  };

  const select = (id: string, value: string, onChange: (e: { target: { value: string } }) => void, items: Place[], loading: boolean, placeholder: string, disabled: boolean) => (
    <div className="relative">
      <select id={id} name={id} value={value} onChange={onChange} disabled={disabled} className={`${inputClass} appearance-none pr-11 disabled:cursor-not-allowed disabled:opacity-60`} {...aria(id)}>
        <option value="" disabled>
          {loading ? "Loading…" : placeholder}
        </option>
        {/* After the server sends the form back, the lists load again; until they do, keep the place already
            picked so the card still counts as filled in and nothing jumps back. */}
        {value && !items.some((p) => p.code === value) && <option value={value}>Loading…</option>}
        {items.map((p) => (
          <option key={p.code} value={p.code}>
            {p.name}
          </option>
        ))}
      </select>
      {chevron}
    </div>
  );

  return (
    <>
      <Field id="addrRegion" label="Region" error={err("addrRegion")}>
        {select("addrRegion", region, pick("addrRegion", setRegion, [() => setProvince(""), () => setCity(""), () => setBarangay("")]), regions.items, regions.loading, "Choose your region", false)}
      </Field>
      {noProvinces ? (
        <input type="hidden" name="addrProvince" value="" />
      ) : (
        <Field id="addrProvince" label="Province" error={err("addrProvince")}>
          {select("addrProvince", province, pick("addrProvince", setProvince, [() => setCity(""), () => setBarangay("")]), provinces.items, provinces.loading, region ? "Choose your province" : "Choose your region first", !region)}
        </Field>
      )}
      <Field id="addrCity" label="City / Municipality" error={err("addrCity")}>
        {select("addrCity", city, pick("addrCity", setCity, [() => setBarangay(""), () => setFilter("")]), cities.items, cities.loading, cityQuery ? "Choose your city or municipality" : noProvinces || !region ? "Choose your region first" : "Choose your province first", !cityQuery)}
      </Field>
      <Field id="addrBarangay" label="Barangay" error={err("addrBarangay")}>
        {barangays.items.length > 15 && (
          <input
            type="search"
            aria-label="Search barangays"
            placeholder="Type to narrow the list"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className={`${inputClass} h-10 text-sm`}
            data-skip-check=""
          />
        )}
        {select("addrBarangay", barangay, pick("addrBarangay", setBarangay, []), shownBarangays, barangays.loading, city ? (needle && shownBarangays.length === 0 ? "No barangay matches" : "Choose your barangay") : "Choose your city first", !city)}
      </Field>
    </>
  );
}
