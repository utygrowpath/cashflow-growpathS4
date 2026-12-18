CREATE TYPE "public"."business_category" AS ENUM('kuliner', 'kerajinan', 'jasa', 'bisnis-digital', 'industri');--> statement-breakpoint
CREATE TYPE "public"."cashflow_status" AS ENUM('tercatat', 'dibatalkan');--> statement-breakpoint
CREATE TYPE "public"."cashflow_type" AS ENUM('pemasukan', 'pengeluaran');--> statement-breakpoint
CREATE TYPE "public"."cluster" AS ENUM('Kuliner', 'Kriya & Kreatif', 'Teknologi & Karier', 'UMKM Binaan', 'Sponsor & Mitra');--> statement-breakpoint
CREATE TYPE "public"."event_category" AS ENUM('Tiket & Registrasi', 'Tenant & Booth', 'Sponsor & Mitra', 'Dana Operasional Awal', 'Pemasukan Lainnya', 'Konsumsi Panitia & Tamu', 'Perlengkapan & Logistik', 'Operasional Booth & Panggung', 'Transportasi & Kurir', 'Dokumentasi & Cetak', 'Pengeluaran Lainnya');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('menunggu', 'berhasil', 'ditolak');--> statement-breakpoint
CREATE TYPE "public"."product_category" AS ENUM('Makanan & Minuman', 'Camilan', 'Kerajinan', 'Pakaian & Aksesori', 'Lainnya');--> statement-breakpoint
CREATE TYPE "public"."tenant_status" AS ENUM('aktif', 'menunggu', 'nonaktif');--> statement-breakpoint
CREATE TYPE "public"."tx_source" AS ENUM('pesanan', 'pengeluaran');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'tenant');--> statement-breakpoint
CREATE TYPE "public"."visitor_method" AS ENUM('QR Check-in', 'Manual');--> statement-breakpoint
CREATE TYPE "public"."visitor_session" AS ENUM('Sesi Pagi (08:00–12:00)', 'Sesi Siang (12:00–16:00)', 'Sesi Sore (16:00–19:00)');--> statement-breakpoint
CREATE TABLE "counters" (
	"key" text PRIMARY KEY NOT NULL,
	"value" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"description" text NOT NULL,
	"category" "event_category" NOT NULL,
	"type" "cashflow_type" NOT NULL,
	"amount" bigint NOT NULL,
	"status" "cashflow_status" DEFAULT 'tercatat' NOT NULL,
	"officer" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	CONSTRAINT "event_transactions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" uuid,
	"name" text NOT NULL,
	"unit_price" bigint NOT NULL,
	"quantity" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"order_number" text NOT NULL,
	"status" "order_status" DEFAULT 'menunggu' NOT NULL,
	"total" bigint DEFAULT 0 NOT NULL,
	"rejection_reason" text,
	"validated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" bigint NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"category" "product_category" DEFAULT 'Lainnya' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" text PRIMARY KEY DEFAULT 'main' NOT NULL,
	"event_name" text DEFAULT 'UTY Growpath Expo 2026' NOT NULL,
	"event_date_label" text DEFAULT '7 Desember 2026' NOT NULL,
	"timezone_label" text DEFAULT 'WIB (UTC+7)' NOT NULL,
	"preview_hide_data" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenant_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"order_id" uuid,
	"description" text NOT NULL,
	"type" "cashflow_type" NOT NULL,
	"amount" bigint NOT NULL,
	"source" "tx_source" NOT NULL,
	"status" "cashflow_status" DEFAULT 'tercatat' NOT NULL,
	"note" text,
	"receipt_name" text,
	"receipt_key" text,
	"receipt_mime" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"user_id" uuid,
	"order_seq" integer DEFAULT 0 NOT NULL,
	"name" text NOT NULL,
	"owner_name" text NOT NULL,
	"phone" text,
	"email" text,
	"business_category" "business_category",
	"cluster" "cluster",
	"booth_code" text,
	"slug" text NOT NULL,
	"fee_amount" bigint DEFAULT 0 NOT NULL,
	"paid" boolean DEFAULT false NOT NULL,
	"status" "tenant_status" DEFAULT 'menunggu' NOT NULL,
	"payment_method" text DEFAULT 'QRIS' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_code_unique" UNIQUE("code"),
	CONSTRAINT "tenants_booth_code_unique" UNIQUE("booth_code"),
	CONSTRAINT "tenants_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role" "user_role" NOT NULL,
	"username" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "visitors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"affiliation" text DEFAULT 'Umum' NOT NULL,
	"session" "visitor_session" NOT NULL,
	"method" "visitor_method" DEFAULT 'Manual' NOT NULL,
	"checked_in_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visitors_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_transactions" ADD CONSTRAINT "tenant_transactions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_transactions" ADD CONSTRAINT "tenant_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_event_tx_occurred" ON "event_transactions" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "idx_event_tx_status" ON "event_transactions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_event_tx_category" ON "event_transactions" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_order_items_order" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_orders_tenant_number" ON "orders" USING btree ("tenant_id","order_number");--> statement-breakpoint
CREATE INDEX "idx_orders_tenant_status_created" ON "orders" USING btree ("tenant_id","status","created_at");--> statement-breakpoint
CREATE INDEX "idx_products_tenant_active" ON "products" USING btree ("tenant_id","active");--> statement-breakpoint
CREATE INDEX "idx_tenant_tx_tenant_created" ON "tenant_transactions" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_tenant_tx_income_per_order" ON "tenant_transactions" USING btree ("order_id") WHERE "tenant_transactions"."type" = 'pemasukan';--> statement-breakpoint
CREATE INDEX "idx_tenants_status" ON "tenants" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_users_role" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "idx_visitors_checked_in" ON "visitors" USING btree ("checked_in_at");