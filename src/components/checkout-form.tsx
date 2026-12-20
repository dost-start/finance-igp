"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { createOrder, type CheckoutState } from "@/app/(store)/checkout/actions";
import { useCart } from "@/lib/cart-store";
import { lineId } from "@/lib/cart";
import { SINGLE_STICKER_NOTICE, describeSelection, singleStickerLines } from "@/lib/sticker-pack";
import { formatPeso } from "@/lib/money";
import { AddressFields } from "@/components/address-fields";
import { FIELD_NAMES, fieldError, type FieldName } from "@/lib/checkout";
import { capPhoneInput } from "@/lib/phone";
import { suggestSchoolNames } from "@/lib/school-abbreviations";
import { YEAR_LEVELS } from "@/lib/year-level";

const inputClass =
  "mt-1.5 h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-base outline-none transition hover:border-zinc-400 focus-visible:border-brand-blue focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/25 aria-[invalid=true]:border-red-600 aria-[invalid=true]:ring-red-600/15 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-zinc-500";

// The mobile number box takes digits only (and a + to start +63), at most 10 after the 0 or +63; anything else
// typed or pasted is dropped on the spot, and the caret stays where the buyer was typing.
function keepPhoneDigits(e: FormEvent<HTMLInputElement>) {
  const el = e.currentTarget;
  const next = capPhoneInput(el.value);
  if (next === el.value) return;
  const caret = Math.max(0, (el.selectionStart ?? el.value.length) - (el.value.length - next.length));
  el.value = next;
  el.setSelectionRange(caret, caret);
}

function Field({ id, label, hint, error, children }: { id: string; label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-medium leading-5 text-red-700 dark:text-red-400">
          <svg viewBox="0 0 20 20" className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" fill="currentColor">
            <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-.9 4.2h1.8v5h-1.8v-5Zm0 6.4h1.8v1.8H9.1v-1.8Z" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}

// One numbered card of the form: a yellow step badge, a title and a line saying why we ask. Cards stay mounted
// when it is not their turn (just hidden), so everything typed is still sent when the order is placed.
function Section({ n, title, note, shown, leaving, footer, children }: { n: number; title: string; note: string; shown: boolean; leaving: boolean; footer: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`section-${n}`} hidden={!shown} data-leaving={shown && leaving ? "" : undefined} className="step-card lift-card rounded-3xl border border-zinc-200/70 bg-white p-5 sm:p-7 dark:border-zinc-800 dark:bg-zinc-900">
      <header className="flex items-start gap-3.5">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-yellow text-base font-extrabold text-zinc-950">
          {n}
        </span>
        <div>
          <h2 id={`section-${n}`} className="text-xl font-extrabold tracking-tight">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{note}</p>
        </div>
      </header>
      <div className="mt-6 grid gap-5">{children}</div>
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">{footer}</div>
    </section>
  );
}

const STEP_TITLES = ["About you", "Delivery", "Email"] as const;

// The fields of each card. A card's Continue stays put until every one of them passes the same rules the
// server uses (src/lib/checkout.ts); the server still checks everything again.
const STEP_FIELDS: Record<number, FieldName[]> = {
  1: ["name", "university", "universityAddress", "yearLevel"],
  2: ["addrRegion", "addrProvince", "addrCity", "addrBarangay", "addrStreet", "addrPostal", "homeLandmark", "contactNumber"],
  3: ["email", "emailConfirm", "consent"],
};
const STEP_OF: Record<string, number> = Object.fromEntries(Object.entries(STEP_FIELDS).flatMap(([n, fs]) => fs.map((f) => [f, Number(n)])));

// The element to focus for a field with a problem. The barangay's code sits in a hidden field, so the visible
// text box (same id) is the one to focus; ids come first in document order there.
const focusTarget = (name: string) => `[id="${name}"]:not([type=hidden]), [name="${name}"]:not([type=hidden])`;

const isField = (n: string): n is FieldName => (FIELD_NAMES as readonly string[]).includes(n);

// Checks one card's fields in the form as it stands. The Province dropdown is only required when it is shown
// (NCR has none).
function checkStep(form: HTMLFormElement, step: number): Record<string, string> {
  const fd = new FormData(form);
  const all = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
  const out: Record<string, string> = {};
  for (const f of STEP_FIELDS[step] ?? []) {
    const value = all[f] ?? "";
    if (f === "addrProvince") {
      if (form.querySelector("select#addrProvince") && !value) out[f] = "Choose your province";
      continue;
    }
    const e = fieldError(f, value, all);
    if (e) out[f] = e;
  }
  return out;
}

// What the courier will read, from what is typed and picked in the form right now: name, mobile, the address on
// one line, landmark and postal code, each as entered.
type CourierRow = [label: string, value: string];
function courierDetails(form: HTMLFormElement): CourierRow[] {
  const text = (id: string) => {
    const el = form.querySelector<HTMLSelectElement>(`select#${id}`);
    return el && el.value ? (el.selectedOptions[0]?.textContent ?? "") : "";
  };
  const value = (id: string) => (form.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "").trim();
  const province = text("addrProvince");
  const barangay = form.querySelector<HTMLInputElement>("input#addrBarangay")?.dataset.picked ?? "";
  const address = [value("addrStreet"), barangay, text("addrCity"), province === "Cities not in a province" ? "" : province, text("addrRegion")].filter(Boolean).join(", ");
  const rows: CourierRow[] = [
    ["Name", value("name")],
    ["Mobile", value("contactNumber")],
    ["Address", address],
    ["Landmark", value("homeLandmark")],
    ["Postal code", value("addrPostal")],
  ];
  return rows.filter(([, v]) => v);
}

const backBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-zinc-300 px-5 py-3 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800";
const nextBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-sky-800 px-7 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700";

// Three segments showing how far along the buyer is; finished ones go back when tapped.
function Progress({ step, onGo }: { step: number; onGo: (n: number) => void }) {
  return (
    <nav aria-label="Checkout progress">
      <ol className="grid grid-cols-3 gap-2">
        {STEP_TITLES.map((t, i) => {
          const n = i + 1;
          const done = n < step;
          return (
            <li key={t} aria-current={n === step ? "step" : undefined}>
              <button
                type="button"
                disabled={!done}
                onClick={() => onGo(n)}
                className="group block w-full text-left disabled:cursor-default"
              >
                <span className={"block h-1.5 rounded-full transition-colors " + (n <= step ? "bg-brand-yellow" : "bg-zinc-200 dark:bg-zinc-800")} />
                <span className={"mt-2 block text-xs font-semibold " + (n === step ? "text-zinc-900 dark:text-zinc-100" : done ? "text-zinc-600 group-hover:underline dark:text-zinc-300" : "text-zinc-400 dark:text-zinc-500")}>
                  {n}. {t}
                  {done ? " ✓" : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// The school name is typed freely, so when it looks like an abbreviation (UP, DLSU, FEU...) we offer the full
// name as a tap-to-accept suggestion. The input stays uncontrolled-looking but is controlled so we can fill it.
function UniversityInput({ initial, error }: { initial: string; error?: string }) {
  const [value, setValue] = useState(initial);
  const [generated, setGenerated] = useState<Record<string, string[]> | null>(null);
  // The big acronym list loads on first use, so it never weighs on the page itself.
  useEffect(() => {
    if (generated || value.trim().length < 2) return;
    let live = true;
    import("@/lib/school-acronyms.generated").then((m) => live && setGenerated(m.SCHOOL_ACRONYMS));
    return () => {
      live = false;
    };
  }, [value, generated]);
  const suggestions = suggestSchoolNames(value, generated);
  return (
    <Field
      id="university"
      label="Name of University/College"
      hint="Please type the full name, not the abbreviation (for example, “University of the Philippines Diliman”, not “UPD”)."
      error={error}
    >
      <input
        id="university"
        name="university"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoComplete="organization"
        className={inputClass}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "university-error" : "university-hint"}
      />
      {suggestions.length > 0 && (
        <p className="mt-1 text-sm" role="status">
          Do you mean{" "}
          {suggestions.map((name, i) => (
            <span key={name}>
              {i > 0 && (i === suggestions.length - 1 ? " or " : ", ")}
              <button
                type="button"
                onClick={() => setValue(name)}
                className="font-semibold text-sky-800 underline underline-offset-2 hover:text-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:text-sky-300"
              >
                {name}
              </button>
            </span>
          ))}
          ?
        </p>
      )}
    </Field>
  );
}

// Email is typed twice. Besides the server check on submit, tell the buyer live while the two differ
// (compared the way the server does: trimmed, lowercase).
function EmailFields({
  initialEmail,
  initialConfirm,
  emailError,
  confirmError,
}: {
  initialEmail: string;
  initialConfirm: string;
  emailError?: string;
  confirmError?: string;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [confirm, setConfirm] = useState(initialConfirm);
  const norm = (v: string) => v.trim().toLowerCase();
  const mismatch = confirm !== "" && norm(email) !== norm(confirm);
  const matches = confirm !== "" && !mismatch;
  const shownConfirmError = confirmError ?? (mismatch ? "The two email addresses do not match" : undefined);
  return (
    <>
      <Field id="email" label="Email address" hint="Your Order ID and updates are sent here, so double-check it." error={emailError}>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "email-error" : undefined}
        />
      </Field>
      <Field id="emailConfirm" label="Confirm email address" error={shownConfirmError}>
        <input
          id="emailConfirm"
          name="emailConfirm"
          type="email"
          autoComplete="off"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputClass}
          aria-invalid={shownConfirmError ? true : undefined}
          aria-describedby={shownConfirmError ? "emailConfirm-error" : undefined}
        />
        {matches && !confirmError && (
          <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400" role="status">
            Email addresses match.
          </p>
        )}
      </Field>
    </>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 py-3.5 text-base font-bold text-zinc-950 transition hover:-translate-y-0.5 hover:bg-brand-yellow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow disabled:translate-y-0 disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? "Saving your order…" : "Continue to payment"}
      {!pending && (
        <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 10h12m0 0-5-5m5 5-5 5" />
        </svg>
      )}
    </button>
  );
}

export function CheckoutForm() {
  const router = useRouter();
  const { ready, items, count, total, clear } = useCart();
  const [state, formAction] = useActionState<CheckoutState | null, FormData>(createOrder, null);
  const keyRef = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(1);
  const [leaving, setLeaving] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [courier, setCourier] = useState<CourierRow[]>([]);
  // Fields the buyer has edited since the server last complained: their old message goes away at once.
  const [edited, setEdited] = useState<Record<string, true>>({});
  const [seenState, setSeenState] = useState(state);
  // When the server sends the form back with problems, reopen the earliest card that has one.
  if (state !== seenState) {
    setSeenState(state);
    if (state && !state.ok) {
      const bad = Object.keys(state.errors ?? {}).map((k) => STEP_OF[k] ?? 3);
      setStep(bad.length ? Math.min(...bad) : 3);
      setStepErrors({});
      setEdited({});
    }
  }

  useEffect(() => {
    if (state?.ok) {
      clear();
      router.push(`/pay/${state.orderUuid}`);
    }
    // clear and router are stable for this purpose; we only react to a new result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (!ready && !state?.ok) {
    return (
      <div role="status" aria-busy="true" className="mt-8 h-64 animate-pulse rounded-3xl bg-zinc-100 dark:bg-zinc-900">
        <span className="sr-only">Loading checkout</span>
      </div>
    );
  }

  if (items.length === 0 && !state?.ok) {
    return (
      <section className="lift-panel relative isolate mt-8 overflow-hidden rounded-3xl bg-brand-blue px-6 py-10 text-zinc-950 sm:px-10">
        <div aria-hidden="true" className="absolute -right-10 -top-10 -z-10 size-40 rounded-bl-full bg-brand-yellow sm:size-56" />
        <div aria-hidden="true" className="shop-dots absolute inset-0 -z-10" />
        <div className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
          <div>
            <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">Your cart is empty.</p>
            <p className="mt-2 max-w-sm font-medium text-zinc-950/80">Add something from the shop before checking out.</p>
            <Link href="/" className="mt-6 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5">
              Browse the shop
            </Link>
          </div>
          <Image src="/brand/nova-blue.webp" alt="" width={900} height={876} unoptimized className="shop-float mx-auto h-auto w-32 drop-shadow-xl sm:w-44" />
        </div>
      </section>
    );
  }

  // Single stickers are no longer sold: the buyer removes them in the cart first (the server refuses them too).
  const retiredStickers = singleStickerLines(items);
  if (retiredStickers.length > 0 && !state?.ok) {
    return (
      <section role="alert" className="mt-8 rounded-3xl border border-amber-300 bg-amber-50 p-6 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
        <p className="text-lg font-bold">Your cart has stickers we no longer sell</p>
        <p className="mt-2 text-sm font-medium">
          {SINGLE_STICKER_NOTICE} ({retiredStickers.map((i) => i.name).join(", ")})
        </p>
        <Link href="/cart" className="mt-5 inline-flex items-center rounded-full bg-zinc-950 px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 dark:bg-brand-yellow dark:text-zinc-950">
          Go to your cart
        </Link>
      </section>
    );
  }

  const failed = state && !state.ok ? state : null;
  const errors: Record<string, string | undefined> = failed?.errors ?? {};
  const err = (k: string) => (edited[k] ? undefined : (stepErrors[k] ?? errors[k]));
  const val = (k: string) => failed?.values?.[k] ?? "";
  const aria = (k: string) => ({
    "aria-invalid": err(k) ? true : undefined,
    "aria-describedby": err(k) ? `${k}-error` : undefined,
  });

  // Before anything is sent, every card is checked again (the last one, email and consent, for the first time),
  // so a mistyped email never leaves the page. Stopping here in onSubmit, not in the action, keeps what was
  // typed: React clears a form once its action has run.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    for (const n of [1, 2, 3]) {
      const problems = checkStep(formRef.current!, n);
      if (Object.keys(problems).length) {
        e.preventDefault();
        if (n !== step) goTo(n);
        setStepErrors(problems);
        setEdited({});
        requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(focusTarget(Object.keys(problems)[0]))?.focus());
        return;
      }
    }
  };

  // One checkout page load keeps one key, so a double tap can never create two orders.
  const submit = (fd: FormData) => {
    fd.set("idempotencyKey", (keyRef.current ??= crypto.randomUUID()));
    fd.set("items", JSON.stringify(items.map((i) => ({ productId: i.productId, size: i.size, quantity: i.quantity, ...(i.selection?.length ? { selection: i.selection } : {}) }))));
    return formAction(fd);
  };

  // The card on screen eases out, then the next one eases in (skipped for people who ask for less motion).
  const goTo = (n: number) => {
    if (leaving) return;
    const swap = () => {
      setStep(n);
      setStepErrors({});
      setLeaving(false);
      requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return swap();
    setLeaving(true);
    setTimeout(swap, 170);
  };

  // Opens the next card once every field on this one passes; otherwise says what is wrong and stays put.
  const next = () => {
    const problems = checkStep(formRef.current!, step);
    if (Object.keys(problems).length) {
      setStepErrors(problems);
      setEdited({});
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(focusTarget(Object.keys(problems)[0]))?.focus());
      return;
    }
    if (step === 2) setCourier(courierDetails(formRef.current!));
    goTo(step + 1);
  };

  // Each field is checked as the buyer leaves it (only once something was typed, so tabbing past an empty
  // field does not shout).
  const onBlur = (e: FocusEvent<HTMLFormElement>) => {
    const el = e.target as unknown as HTMLInputElement;
    if (!isField(el.name) || el.type === "checkbox" || el.tagName === "SELECT" || !el.value.trim()) return;
    const all = Object.fromEntries([...new FormData(formRef.current!).entries()].map(([k, v]) => [k, String(v)]));
    const problem = fieldError(el.name, el.value, all);
    setStepErrors((p) => {
      const rest = { ...p };
      if (problem) rest[el.name] = problem;
      else delete rest[el.name];
      return rest;
    });
    if (problem) setEdited((p) => {
      const rest = { ...p };
      delete rest[el.name];
      return rest;
    });
  };

  // Enter in a field moves on instead of placing the order before the last card.
  // Dropdowns are handled on change, not input: a pick fires input first and change a moment later, and a
  // re-render in between snaps a controlled dropdown (region, province, city) back to its old value, so the
  // buyer's first pick was lost and they had to pick twice.
  const onInput = (e: FormEvent<HTMLFormElement>) => {
    if ((e.target as HTMLElement).tagName === "SELECT") return;
    markEdited((e.target as HTMLInputElement).name);
  };
  const onChange = (e: FormEvent<HTMLFormElement>) => {
    if ((e.target as HTMLElement).tagName === "SELECT") markEdited((e.target as HTMLSelectElement).name);
  };
  const markEdited = (name: string) => {
    if (!name) return;
    setEdited((p) => (p[name] ? p : { ...p, [name]: true }));
    setStepErrors((p) => {
      if (!(name in p)) return p;
      const rest = { ...p };
      delete rest[name];
      return rest;
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === "Enter" && step < 3 && (e.target as HTMLElement).tagName === "INPUT") {
      e.preventDefault();
      next();
    }
  };

  const arrowRight = (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10h12m0 0-5-5m5 5-5 5" />
    </svg>
  );
  const arrowLeft = (
    <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 10H4m0 0 5-5m-5 5 5 5" />
    </svg>
  );

  return (
    <form ref={formRef} action={submit} onSubmit={onSubmit} onKeyDown={onKeyDown} onInput={onInput} onChange={onChange} onBlur={onBlur} className="mt-8 grid scroll-mt-4 items-start gap-6 lg:grid-cols-[1fr_24rem] lg:gap-8" noValidate>
      <div key={failed ? JSON.stringify([failed.values, failed.errors, failed.message]) : "initial"} className="space-y-5">
        {failed?.message && (
          <p role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            {failed.message}
          </p>
        )}

        <div className="page-enter" style={{ "--enter-delay": "60ms" } as CSSProperties}>
          <Progress step={step} onGo={goTo} />
        </div>

        <Section
          n={1}
          title="About you"
          note="Who the order is for, and the school we tie it to."
          shown={step === 1}
          leaving={leaving}
          footer={
            <>
              <Link href="/cart" className={backBtn}>
                {arrowLeft} Back to cart
              </Link>
              <button type="button" onClick={next} className={nextBtn}>
                Continue {arrowRight}
              </button>
            </>
          }
        >
          <Field id="name" label="Full name" error={err("name")}>
            <input id="name" name="name" autoComplete="name" placeholder="Juan Dela Cruz" defaultValue={val("name")} className={inputClass} {...aria("name")} />
          </Field>
          <UniversityInput initial={val("university")} error={err("university")} />
          <Field id="universityAddress" label="University/College Address" error={err("universityAddress")}>
            <input id="universityAddress" name="universityAddress" placeholder="Street, city, province" defaultValue={val("universityAddress")} className={inputClass} {...aria("universityAddress")} />
          </Field>
          <Field id="yearLevel" label="Year level" error={err("yearLevel")}>
            <div className="relative">
              <select id="yearLevel" name="yearLevel" defaultValue={val("yearLevel")} className={`${inputClass} appearance-none pr-11`} {...aria("yearLevel")}>
                <option value="" disabled>
                  Choose your year level
                </option>
                {YEAR_LEVELS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-4 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 7.5 5 5 5-5" />
              </svg>
            </div>
          </Field>
        </Section>

        <Section
          n={2}
          title="Delivery details"
          note="Where the rider should find you, and how to reach you."
          shown={step === 2}
          leaving={leaving}
          footer={
            <>
              <button type="button" onClick={() => goTo(1)} className={backBtn}>
                {arrowLeft} Back
              </button>
              <button type="button" onClick={next} className={nextBtn}>
                Continue {arrowRight}
              </button>
            </>
          }
        >
          <AddressFields
            initial={{ addrRegion: val("addrRegion"), addrProvince: val("addrProvince"), addrCity: val("addrCity"), addrBarangay: val("addrBarangay") }}
            inputClass={inputClass}
            Field={Field}
            err={err}
            onPicked={(name) => setStepErrors((p) => {
              if (!(name in p)) return p;
              const rest = { ...p };
              delete rest[name];
              return rest;
            })}
          />
          <Field id="addrStreet" label="House or unit number, building, street" error={err("addrStreet")}>
            <input id="addrStreet" name="addrStreet" autoComplete="address-line1" maxLength={150} placeholder="Unit 4B, 123 Rizal Street" defaultValue={val("addrStreet")} className={inputClass} {...aria("addrStreet")} />
          </Field>
          <Field id="addrPostal" label={<span className="whitespace-nowrap">Postal code <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span></span>} error={err("addrPostal")}>
            <input id="addrPostal" name="addrPostal" inputMode="numeric" autoComplete="postal-code" maxLength={4} placeholder="1100" defaultValue={val("addrPostal")} className={inputClass} {...aria("addrPostal")} />
          </Field>
          <Field id="homeLandmark" label="Landmark near your home" hint="Words only, no links." error={err("homeLandmark")}>
            <input id="homeLandmark" name="homeLandmark" maxLength={100} placeholder="Beside the barangay hall" defaultValue={val("homeLandmark")} className={inputClass} {...aria("homeLandmark")} />
          </Field>
          <Field id="contactNumber" label="Mobile number" hint="A Philippine mobile number, like 09171234567. The rider may call or text it, and its last 4 digits let you track your order." error={err("contactNumber")}>
            <input id="contactNumber" name="contactNumber" type="tel" inputMode="tel" autoComplete="tel" placeholder="09171234567" defaultValue={val("contactNumber")} onInput={keepPhoneDigits} className={inputClass} {...aria("contactNumber")} />
          </Field>
          <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">Your address is used only to deliver this order through J&amp;T or LBC.</p>
        </Section>

        <Section
          n={3}
          title="Email"
          note="Your Order ID and every status update are sent here."
          shown={step === 3}
          leaving={leaving}
          footer={
            <>
              <button type="button" onClick={() => goTo(2)} className={backBtn}>
                {arrowLeft} Back
              </button>
              <div className="sm:w-72">
                <SubmitButton />
              </div>
            </>
          }
        >
          {courier.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">This is what the courier will see</p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                {courier.map(([label, v]) => (
                  <div key={label} className="contents">
                    <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
                    <dd className="min-w-0 break-words font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              <button type="button" onClick={() => goTo(2)} className="mt-2 text-xs font-semibold text-sky-800 underline underline-offset-2 dark:text-sky-300">
                Change the address
              </button>
            </div>
          )}
          <EmailFields initialEmail={val("email")} initialConfirm={val("emailConfirm")} emailError={err("email")} confirmError={err("emailConfirm")} />
          <div className="rounded-2xl bg-zinc-100 p-4 dark:bg-white/5">
            <label className="flex items-start gap-3 text-sm leading-6 text-zinc-700 dark:text-zinc-200">
              <input type="checkbox" name="consent" defaultChecked={val("consent") === "on"} className="mt-1 size-4 shrink-0" aria-invalid={err("consent") ? true : undefined} aria-describedby={err("consent") ? "consent-error" : undefined} />
              <span>
                I have read the{" "}
                <Link href="/privacy" target="_blank" className="font-medium text-sky-800 underline underline-offset-4 dark:text-brand-yellow">
                  Privacy Notice
                </Link>{" "}
                and agree that START-DOST may use my details to process and deliver my order.
              </span>
            </label>
            {err("consent") && (
              <p id="consent-error" role="alert" className="mt-2 text-xs font-medium text-red-700 dark:text-red-300">
                {err("consent")}
              </p>
            )}
          </div>
        </Section>

        {/* Honeypot: hidden from people, tempting to bots */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>
      </div>

      {/* The summary: a light card in light mode, the brand's dark ground in dark mode. Not sticky, so the page scrolls as one. Consent and the order button sit on the last card. */}
      <aside style={{ "--enter-delay": "140ms" } as CSSProperties} className="page-enter lift-card relative isolate overflow-hidden rounded-3xl border border-zinc-200/70 bg-white p-6 text-zinc-900 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100">
        <div aria-hidden="true" className="absolute -right-8 -top-8 -z-10 size-24 rounded-bl-full bg-brand-blue" />
        <h2 className="text-lg font-bold">Order summary</h2>
        <ul className="mt-4 divide-y divide-zinc-200 dark:divide-white/10 text-sm">
          {items.map((i) => (
            <li key={lineId(i)} className="flex gap-3 py-3 first:pt-0">
              <Image src={i.image ?? "/products/jacket.svg"} alt="" width={56} height={56} unoptimized className="size-14 shrink-0 rounded-xl bg-product-backdrop object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{i.name}</p>
                <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                  {i.selection?.length ? "Pack" : `Size ${i.size}`} · {i.quantity} × {formatPeso(i.unitPriceCentavos)}
                </p>
                {i.selection?.length ? <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Stickers: {describeSelection(i.selection)}</p> : null}
              </div>
              <p className="shrink-0 font-semibold tabular-nums">{formatPeso(i.unitPriceCentavos * i.quantity)}</p>
            </li>
          ))}
        </ul>
        <p className="flex items-baseline justify-between border-t border-zinc-200 dark:border-white/10 pt-5">
          <span className="font-semibold">
            Total <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">({count} {count === 1 ? "item" : "items"})</span>
          </span>
          <span className="text-3xl font-extrabold tabular-nums">{formatPeso(total)}</span>
        </p>
        <p className="mt-2 text-xs leading-5 text-zinc-500 dark:text-zinc-400">You pay this full amount by QR on the next screen. We confirm the final total when you continue.</p>

        <p className="mt-4 text-center text-sm">
          <Link href="/cart" className="text-zinc-500 underline underline-offset-4 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
            Edit cart
          </Link>
        </p>
      </aside>
    </form>
  );
}
