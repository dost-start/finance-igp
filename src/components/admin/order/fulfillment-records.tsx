import type { schema } from "@/db";

type Order = typeof schema.orders.$inferSelect;

// What was recorded about production, shipping and delivery.
export function FulfillmentRecords({ order }: { order: Order }) {
  void order;
  return null;
}
