CREATE TABLE "replaced_receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_uuid" uuid NOT NULL,
	"channel" text NOT NULL,
	"reference_number" text NOT NULL,
	"drive_file_id" text,
	"ocr_amount" text,
	"ocr_reference" text,
	"ocr_result" "ocr_result" NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL,
	"replaced_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "replaced_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "submission_reference" text DEFAULT ('SR-' || upper(substr(gen_random_uuid()::text, 1, 8))) NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "production_batch" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "courier" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "tracking_number" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "tracking_link" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_note" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "amount_received_centavos" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "refund_centavos" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "refund_reason" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payout_reference" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "replaced_receipts" ADD CONSTRAINT "replaced_receipts_order_uuid_orders_id_fk" FOREIGN KEY ("order_uuid") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "replaced_receipts" ADD CONSTRAINT "replaced_receipts_replaced_by_admin_accounts_id_fk" FOREIGN KEY ("replaced_by") REFERENCES "public"."admin_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "replaced_receipts_order_idx" ON "replaced_receipts" USING btree ("order_uuid");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_submission_reference_unique" UNIQUE("submission_reference");