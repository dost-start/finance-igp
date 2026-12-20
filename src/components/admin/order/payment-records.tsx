import type { schema } from "@/db";

type Order = typeof schema.orders.$inferSelect;

// What was recorded about the money: replaced receipts, amount received and the refund.
export function PaymentRecords({ order }: { order: Order }) {
  void order;
  return null;
}
