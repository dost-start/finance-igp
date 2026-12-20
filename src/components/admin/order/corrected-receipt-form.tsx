"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { MAX_RECEIPT_BYTES } from "@/lib/receipt";

const input =
  "mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus-visible:border-brand-blue focus-visible:ring-4 focus-visible:ring-brand-blue/25 dark:border-zinc-700 dark:bg-zinc-950";

export function CorrectedReceiptForm({ orderUuid, channels }: { orderUuid: string; channels: { key: string; label: string }[] }) {
  const router = useRouter();
  const uid = useId();
  const [channel, setChannel] = useState(channels[0]?.key ?? "");
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    if (!file) return setError("Choose the receipt image.");
    if (file.size > MAX_RECEIPT_BYTES) return setError("That image is too large (4 MB at most). Try a screenshot.");
    setPending(true);
    try {
      const fd = new FormData();
      fd.set("channel", channel);
      fd.set("reference", reference);
      fd.set("receipt", file);
      const res = await fetch(`/api/admin/orders/${orderUuid}/corrected-receipt`, { method: "POST", body: fd });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Something went wrong and nothing was changed. Please try again.");
        return;
      }
      router.push(`/admin/orders/${orderUuid}?done=status`);
      router.refresh();
    } catch {
      setError("The upload did not go through. Nothing was changed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3" aria-describedby={error ? `${uid}-error` : undefined}>
      <h3 className="text-sm font-bold">Add the corrected receipt</h3>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">Use the image the buyer sent through the ticket form. The order goes back to Pending Payment. The buyer is not emailed.</p>
      <div>
        <label htmlFor={`${uid}-file`} className="text-sm font-medium">
          Receipt image
        </label>
        <input id={`${uid}-file`} type="file" accept="image/jpeg,image/png,image/webp" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={`${input} file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-sm dark:file:bg-zinc-800`} />
      </div>
      <div>
        <label htmlFor={`${uid}-channel`} className="text-sm font-medium">
          Payment channel
        </label>
        <select id={`${uid}-channel`} value={channel} onChange={(e) => setChannel(e.target.value)} required className={input}>
          {channels.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${uid}-ref`} className="text-sm font-medium">
          Reference number
        </label>
        <input id={`${uid}-ref`} value={reference} onChange={(e) => setReference(e.target.value)} required minLength={4} maxLength={40} autoComplete="off" className={input} />
      </div>
      {error && (
        <p id={`${uid}-error`} role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="w-full rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium hover:bg-zinc-100 disabled:cursor-wait disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800">
        {pending ? "Uploading…" : "Save corrected receipt"}
      </button>
    </form>
  );
}
