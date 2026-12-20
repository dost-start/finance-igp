import type { schema } from "@/db";

type Order = typeof schema.orders.$inferSelect;

// On a rejected order: finance attaches the receipt the buyer sent through the ticket form.
export function CorrectedReceipt({ order }: { order: Order }) {
  void order;
  return null;
}
