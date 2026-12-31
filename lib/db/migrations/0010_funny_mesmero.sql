-- Idempoten (IF NOT EXISTS/IF EXISTS): database aktif pernah disinkronkan lewat
-- db:push, jadi sebagian perubahan di bawah sudah ada di DB — tanpa ini
-- transaksi migrasi gagal dan seluruh file ikut rollback.
CREATE TABLE IF NOT EXISTS "umkm_recaps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_day" integer NOT NULL,
	"tenant_name" text NOT NULL,
	"income" bigint DEFAULT 0 NOT NULL,
	"expense" bigint DEFAULT 0 NOT NULL,
	"recorded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX IF EXISTS "tenants_tenant_number_unique";--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "event_date_label" SET DEFAULT '7–8 Januari 2027';--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "event_day" integer;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_umkm_recaps_day_created" ON "umkm_recaps" USING btree ("event_day","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tenants_event_day_tenant_number_unique" ON "tenants" USING btree ("event_day","tenant_number");
