CREATE TYPE "public"."tenant_type" AS ENUM('kwu', 'umum');--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "tenant_type" "tenant_type";--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "npm" text;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "prodi" text;