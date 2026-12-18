"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { matchPlaces, settledPlace } from "@/lib/place-match";

// Region, then Province, then City/Municipality, then Barangay, from PSA's official PSGC list (served one level at
// a time by /api/psgc), then the typed street line. Built to the address-capture plan of Dec 15: written text a
// courier can use, no Google Maps link. NCR has no provinces, so its Province dropdown is skipped. The server
// checks every code again (src/lib/psgc).
type Place = { code: string; name: string };

// NCR is the one region with no provinces. Detected by its code, so a list that failed to load is never
// mistaken for NCR (which used to hide the Province dropdown).
const NCR = "1300000000";

// A failed load is not cached, so Try again really asks the server again.
const cache = new Map<string, Promise<Place[]>>();
function load(query: string): Promise<Place[]> {
  let p = cache.get(query);
  if (!p) {
    p = fetch(`/api/psgc${query}`)
      .then((r) => {
        if (!r.ok) throw new Error(`psgc ${r.status}`);
        return r.json();
      })
      .then((d: { items: Place[] }) => d.items);
    p.catch(() => cache.delete(query));
    cache.set(query, p);
  }
  return p;
}

// Loads every list above barangays in one request, once per page, and files each under its own query so
// load() answers from memory. Lists already asked for are left alone. If it fails, each level still loads on
// its own.
let warmed: Promise<void> | null = null;
function warmUp(): Promise<void> {
  warmed ??= fetch("/api/psgc?tree=1")
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { lists?: Record<string, Place[]> } | null) => {
      for (const [query, items] of Object.entries(d?.lists ?? {})) if (!cache.has(query)) cache.set(query, Promise.resolve(items));
    })
    .catch(() => {});
  return warmed;
}

type List = { items: Place[]; loading: boolean; failed: boolean; retry: () => void };

// Loads one list whenever its query changes; null query = nothing to load yet.
function useList(query: string | null): List {
  const [state, setState] = useState<{ query: string | null; items: Place[]; failed: boolean }>({ query: null, items: [], failed: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (query === null) return;
    let live = true;
    load(query).then(
      (items) => live && setState({ query, items, failed: false }),
      () => live && setState({ query, items: [], failed: true }),
    );
    return () => {
      live = false;
    };
  }, [query, attempt]);
  const retry = () => {
    setState({ query: null, items: [], failed: false });
    setAttempt((n) => n + 1);
  };
  if (query === null) return { items: [], loading: false, failed: false, retry };
  const current = state.query === query;
  return { items: current ? state.items : [], loading: !current, failed: current && state.failed, retry };
}

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs font-medium leading-5 text-red-700 dark:text-red-400">
      We couldn&apos;t load the {what} list.
      <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">
        Try again
      </button>
    </p>
  );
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

  useEffect(() => {
    warmUp();
  }, []);
  const regions = useList("");
  const noProvinces = region === NCR;
  const provinces = useList(region && !noProvinces ? `?region=${region}` : null);
  const cityQuery = region && (noProvinces || province) ? `?region=${region}&province=${noProvinces ? "" : province}` : null;
  const cities = useList(cityQuery);
  const barangays = useList(city ? `?city=${city}` : null);

  const aria = (k: string) => ({ "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-error` : undefined });
  const pick = (name: string, set: (v: string) => void, reset: (() => void)[]) => (e: { target: { value: string } }) => {
    set(e.target.value);
    reset.forEach((r) => r());
    onPicked(name);
  };

  const select = (id: string, value: string, onChange: (e: { target: { value: string } }) => void, items: Place[], loading: boolean, placeholder: string, disabled: boolean) => (
    <div className="relative">
      <select id={id} name={id} value={value} onChange={onChange} disabled={disabled || (loading && !value)} aria-busy={loading || undefined} className={`${inputClass} appearance-none pr-11 disabled:cursor-not-allowed disabled:opacity-60`} {...aria(id)}>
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
        {regions.failed && <LoadError what="region" onRetry={regions.retry} />}
      </Field>
      {noProvinces ? (
        <input type="hidden" name="addrProvince" value="" />
      ) : (
        <Field id="addrProvince" label="Province" error={err("addrProvince")}>
          {select("addrProvince", province, pick("addrProvince", setProvince, [() => setCity(""), () => setBarangay("")]), provinces.items, provinces.loading, region ? "Choose your province" : "Choose your region first", !region)}
          {provinces.failed && <LoadError what="province" onRetry={provinces.retry} />}
        </Field>
      )}
      <Field id="addrCity" label="City / Municipality" error={err("addrCity")}>
        {select("addrCity", city, pick("addrCity", setCity, [() => setBarangay("")]), cities.items, cities.loading, cityQuery ? "Choose your city or municipality" : noProvinces || !region ? "Choose your region first" : "Choose your province first", !cityQuery)}
        {cities.failed && <LoadError what="city" onRetry={cities.retry} />}
      </Field>
      <Field id="addrBarangay" label="Barangay" hint={city && !barangays.failed ? "Start typing, then pick from the list." : undefined} error={err("addrBarangay")}>
        <BarangayCombobox
          key={city}
          items={barangays.items}
          loading={barangays.loading}
          value={barangay}
          disabled={!city}
          inputClass={inputClass}
          aria={aria("addrBarangay")}
          onChange={(code) => {
            setBarangay(code);
            if (code) onPicked("addrBarangay");
          }}
        />
        {barangays.failed && <LoadError what="barangay" onRetry={barangays.retry} />}
      </Field>
    </>
  );
}

// One text box for the barangay: the buyer types, the list narrows (src/lib/place-match.ts), and they pick with
// a tap or the arrow keys and Enter. When the typing leaves only one barangay, or the city has only one, it is
// picked for them. The code goes to the server in a hidden field; the text box itself has no name, so a half-typed
// name is never sent.
const MAX_SHOWN = 60;

function BarangayCombobox({
  items,
  loading,
  value,
  disabled,
  inputClass,
  aria,
  onChange,
}: {
  items: Place[];
  loading: boolean;
  value: string;
  disabled: boolean;
  inputClass: string;
  aria: Record<string, unknown>;
  onChange: (code: string) => void;
}) {
  const listId = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const picked = items.find((p) => p.code === value);
  const text = typed ?? picked?.name ?? "";
  const matches = matchPlaces(items, typed ?? "");
  const shown = matches.slice(0, MAX_SHOWN);

  // A city with a single barangay: pick it as soon as the list arrives.
  useEffect(() => {
    if (!value && items.length === 1) onChange(items[0].code);
  }, [items, value, onChange]);

  const choose = (p: Place) => {
    onChange(p.code);
    setTyped(null);
    setOpen(false);
  };

  const onType = (next: string) => {
    setTyped(next);
    setOpen(true);
    setActive(0);
    const settled = next.trim() ? settledPlace(items, next) : null;
    onChange(settled ? settled.code : "");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (shown.length ? (a + step + shown.length) % shown.length : 0));
    } else if (e.key === "Enter") {
      // Enter picks the highlighted barangay instead of moving the form on.
      if (open && shown[active]) {
        e.preventDefault();
        e.stopPropagation();
        choose(shown[active]);
      }
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  // Leaving the box: keep a pick, otherwise settle on an exact or only match, otherwise leave it for the
  // form's own "Choose your barangay" check.
  const onBlur = () => {
    setOpen(false);
    if (typed === null) return;
    const settled = settledPlace(items, typed);
    if (settled) choose(settled);
  };

  const placeholder = disabled ? "Choose your city first" : loading ? "Loading…" : "Type your barangay";
  const expanded = open && !disabled && !loading;

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id="addrBarangay"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && shown[active] ? `${listId}-${shown[active].code}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        disabled={disabled}
        value={text}
        data-picked={picked?.name ?? ""}
        onChange={(e) => onType(e.target.value)}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className={`${inputClass} pr-11 disabled:cursor-not-allowed disabled:opacity-60`}
        {...aria}
      />
      <input type="hidden" name="addrBarangay" value={value} />
      {picked && typed === null ? (
        <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-4 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-emerald-600" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="m4.5 10.5 3.5 3.5 7.5-8" />
        </svg>
      ) : (
        chevron
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Barangays"
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-950"
      >
        {shown.length === 0 && (
          <li className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400" role="option" aria-disabled="true" aria-selected={false}>
            No barangay matches. Check the spelling, or the city above.
          </li>
        )}
        {shown.map((p, i) => (
          <li
            key={p.code}
            id={`${listId}-${p.code}`}
            role="option"
            aria-selected={p.code === value}
            // mousedown, not click, so the pick lands before the text box loses focus
            onMouseDown={(e) => {
              e.preventDefault();
              choose(p);
            }}
            onMouseEnter={() => setActive(i)}
            className={`cursor-pointer px-4 py-2.5 ${i === active ? "bg-sky-50 dark:bg-sky-950" : ""} ${p.code === value ? "font-semibold" : ""}`}
          >
            {p.name}
          </li>
        ))}
        {matches.length > shown.length && (
          <li className="px-4 py-2 text-xs text-zinc-500 dark:text-zinc-400" role="option" aria-disabled="true" aria-selected={false}>
            {matches.length - shown.length} more. Keep typing to narrow the list.
          </li>
        )}
      </ul>
    </div>
  );
}
