ALTER TABLE "orders" ADD COLUMN "address_region_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_region" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_province_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_province" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_city_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_city" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_barangay_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_barangay" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_street" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "address_postal" text;