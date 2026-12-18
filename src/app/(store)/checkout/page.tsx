import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout-form";
import { CheckoutGate } from "@/components/checkout-gate";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

// While the store is closed the form is replaced by a friendly message (CheckoutGate). Placing the
// order is also refused on the server (src/app/checkout/actions.ts), so a page left open cannot get
// around the lock.
export default function CheckoutPage() {
  return (
    <main>
      <div className="page-enter">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Checkout</h1>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">A few details and you are on to payment. It takes about a minute.</p>
        </div>
      </div>
      <CheckoutGate>
        <CheckoutForm />
      </CheckoutGate>
    </main>
  );
}
